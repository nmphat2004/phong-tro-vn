// SCR-CHAT-01 — vùng hội thoại bên phải: tiêu đề, danh sách tin, ô nhập
'use client';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Send } from 'lucide-react';
import type { RefObject } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PriceTag } from '@/components/room/price-tag';
import { formatDateTime } from '@/lib/time-format';
import { CHAT_MESSAGES } from '@/lib/messages/chat';

/** Hội thoại đang mở, đã chuẩn hoá từ store để hiển thị. */
export interface ChatPartner {
	id: string;
	partnerId: string;
	name: string;
	avatar?: string;
	isOwner: boolean;
	roomId: string;
	roomName: string;
	roomImage?: string;
	/** Giá phòng: store đang giữ `number`, API trả chuỗi; `PriceTag` nhận cả hai. */
	roomPrice: string | number;
}

export interface ChatMessage {
	id: string;
	senderId: string;
	content: string;
	sentAt: string;
}

interface ChatAreaProps {
	conversation: ChatPartner;
	messages: ChatMessage[];
	currentUserId?: string;
	onlineUsers: string[];
	messageInput: string;
	onMessageInputChange: (value: string) => void;
	onSend: () => void;
	onBack: () => void;
	messagesEndRef: RefObject<HTMLDivElement | null>;
	/** Ẩn vùng chat khi đang xem danh sách trên điện thoại. */
	hiddenOnMobile: boolean;
}

/**
 * REQ: BR-CHAT-003 (chỉ hai bên của hội thoại thấy tin),
 * `LC-003`/`ADR-018` (giờ hiển thị theo `Asia/Ho_Chi_Minh` qua `formatDateTime`)
 */
export function ChatArea({
	conversation,
	messages,
	currentUserId,
	onlineUsers,
	messageInput,
	onMessageInputChange,
	onSend,
	onBack,
	messagesEndRef,
	hiddenOnMobile,
}: ChatAreaProps) {
	return (
		<div
			className={`flex-1 flex flex-col bg-secondary/10 ${hiddenOnMobile ? 'hidden md:flex' : 'flex'}`}>
			{/* Header */}
			<div className='p-4 border-b border-border/50 bg-card flex items-center justify-between h-16 shrink-0'>
				<div className='flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 text-left'>
					<Button
						variant='ghost'
						size='icon'
						onClick={onBack}
						className='md:hidden -ml-2 rounded-xl h-9 w-9 shrink-0 cursor-pointer hover:bg-secondary'>
						<ArrowLeft className='w-5 h-5' />
					</Button>
					<Avatar className='h-10 w-10 shrink-0'>
						<AvatarImage src={conversation.avatar} />
						<AvatarFallback>
							{conversation.name?.charAt(0).toUpperCase()}
						</AvatarFallback>
					</Avatar>
					<div className='min-w-0'>
						<div className='flex items-center gap-2'>
							<p className='font-bold text-foreground text-sm truncate max-w-[120px] sm:max-w-none'>
								{conversation.name}
							</p>
							{conversation.isOwner ? (
								<Badge
									variant='secondary'
									className='text-[10px] px-1.5 py-0 shrink-0'>
									Chủ trọ
								</Badge>
							) : null}
						</div>
						<p className='text-[11px] text-muted-foreground'>
							{onlineUsers.includes(conversation.partnerId)
								? CHAT_MESSAGES.online
								: CHAT_MESSAGES.offline}
						</p>
					</div>
				</div>
				<Link
					href={`/rooms/${conversation.roomId}`}
					className='flex items-center gap-2 shrink-0 max-w-[45%] hover:opacity-80 transition-opacity'>
					{conversation.roomImage ? (
						<Image
							src={conversation.roomImage}
							alt={conversation.roomName}
							width={36}
							height={36}
							className='h-9 w-9 rounded-lg object-cover'
						/>
					) : null}
					<div className='min-w-0 text-right'>
						<p className='text-xs font-semibold truncate'>
							{conversation.roomName}
						</p>
						<span className='text-[11px]'>
							<PriceTag amount={conversation.roomPrice} size='sm' />
						</span>
					</div>
				</Link>
			</div>

			{/* Messages */}
			<div className='flex-1 overflow-y-auto p-4 space-y-4'>
				{messages.length === 0 ? (
					<div className='h-full flex items-center justify-center'>
						<p className='text-sm text-muted-foreground'>
							Chưa có tin nhắn nào. Hãy bắt đầu trò chuyện.
						</p>
					</div>
				) : (
					messages.map((message, index) => {
						const showDate =
							index === 0 ||
							messages[index - 1].sentAt !== message.sentAt;
						const isMine = message.senderId === currentUserId;

						return (
							<div key={message.id}>
								{showDate ? (
									<div className='text-center text-[11px] text-muted-foreground py-1'>
										{formatDateTime(message.sentAt)}
									</div>
								) : null}
								<div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
									<div
										className={`max-w-[80%] sm:max-w-[70%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed text-left ${
											isMine
												? 'bg-primary text-primary-foreground'
												: 'bg-card border border-border'
										}`}>
										<p className='wrap-break-word whitespace-pre-wrap'>
											{message.content}
										</p>
									</div>
								</div>
							</div>
						);
					})
				)}
				<div ref={messagesEndRef} />
			</div>

			{/* Composer */}
			<div className='p-3 sm:p-4 border-t border-border/50 bg-card shrink-0'>
				<div className='flex items-center gap-2'>
					<div className='flex-1'>
						<Input
							placeholder={CHAT_MESSAGES.messagePlaceholder}
							value={messageInput}
							onChange={(event) => onMessageInputChange(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === 'Enter' && !event.shiftKey) {
									event.preventDefault();
									onSend();
								}
							}}
							className='h-10 text-sm rounded-xl bg-secondary/40 border-border/60 focus-visible:ring-primary/20'
						/>
					</div>
					<Button
						variant='default'
						size='icon'
						onClick={onSend}
						disabled={!messageInput.trim()}
						className='h-10 w-10 rounded-xl cursor-pointer bg-primary text-primary-foreground hover:bg-primary/95 shrink-0'>
						<Send className='w-4 h-4' />
					</Button>
				</div>
			</div>
		</div>
	);
}
