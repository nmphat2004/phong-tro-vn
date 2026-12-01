// SCR-REC-03 — khung chat giữa hai người đã ghép ở ghép (ENG-036)
// REQ: BR-REC-001 (chỉ mở khi cả hai cùng quan tâm), BR-DATA-010 (không lộ dữ
// liệu người khác ngoài nội dung tự họ viết)
'use client';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/auth.store';
import { formatDateTime } from '@/lib/time-format';
import {
	getRoommateMessages,
	sendRoommateMessage,
} from '@/lib/api/room.api';
import { ROOMMATE_CHAT_MESSAGES as M } from '@/lib/messages/roommate-chat';
import { useRoommateSocket } from '@/hooks/useRoommateSocket';
import { markRoommateConversationRead } from '@/lib/api/room.api';

interface RoommateChatPanelProps {
	conversationId: string;
	/** Đóng khung chat — mở lại bằng nút "Nhắn tin". */
	onClose: () => void;
	/** Tên người kia, để hiện ở đầu khung. */
	otherName?: string;
}

/**
 * REQ: `ENG-036`. `Conversation` bắt buộc có `roomId` (người thuê hỏi về một
 * tin), nên chat ở ghép dùng bảng riêng — xem `backend/src/recommendation/roommate-chat.ts`.
 *
	 * **Đã chuyển sang socket** (`ENG-036`): trước đây polling 10 giây nên tin đến
	 * trễ tới 10 giây, và người đang chờ trả lời không biết đối phương vừa nhắn.
	 * Chat chính đã realtime; hai chỗ cùng là "nhắn tin" mà cư xử khác nhau thì
	 * người dùng thấy một chỗ như hỏng.
 * có ở chung không, nên tải lại mỗi 10 giây là đủ. Dùng socket cho nó sẽ phải
 * mở thêm một kênh và một bộ trạng thái cho một việc dùng ngắn.
 */
export function RoommateChatPanel({
	conversationId,
	onClose,
	otherName,
}: RoommateChatPanelProps) {
	const { user } = useAuthStore();
	const queryClient = useQueryClient();
	const [text, setText] = useState('');
	const bottomRef = useRef<HTMLDivElement | null>(null);

	const { data, isLoading } = useQuery({
		queryKey: ['roommate-messages', conversationId],
		queryFn: () => getRoommateMessages(conversationId),
		// Socket lo realtime (ENG-036); polling thưa chỉ là lưới an toàn khi socket rớt
		refetchInterval: 60_000,
		retry: false,
	});

	/**
	 * `ENG-036`: realtime + đánh dấu đã đọc. Người dùng đang mở khung thì tin
	 * trong khung là đã đọc.
	 */
	const { join } = useRoommateSocket({
		onMessage: (message) => {
			if (message.conversationId !== conversationId) return;
			queryClient.invalidateQueries({
				queryKey: ['roommate-messages', conversationId],
			});
		},
		onRead: () => {
			queryClient.invalidateQueries({
				queryKey: ['roommate-messages', conversationId],
			});
		},
	});

	useEffect(() => {
		join(conversationId);
		// Nuốt lỗi: chưa đánh dấu được chỉ là chưa đồng bộ trạng thái đọc,
		// không nên làm phiền người dùng bằng thông báo lỗi.
		void markRoommateConversationRead(conversationId).catch(() => undefined);
	}, [conversationId, join]);

	const mutation = useMutation({
		mutationFn: (content: string) => sendRoommateMessage(conversationId, content),
		onSuccess: () => {
			setText('');
			// Chỉ làm mới cuộc này, không phải cả danh sách
			queryClient.invalidateQueries({
				queryKey: ['roommate-messages', conversationId],
			});
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.sendFailed;
			toast.error(message);
		},
	});

	// Tin mới nhất ở cuối: cuộn xuống sau mỗi lần có tin mới
	const count = data?.data.length ?? 0;
	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [count]);

	// Backend trả tin MỚI NHẤT trước (để phân trang lùi); hiển thị thì đảo lại
	const messages = [...(data?.data ?? [])].reverse();

	return (
		<section className='rounded-xl border border-border bg-card flex flex-col h-[420px]'>
			<header className='px-4 py-2 border-b border-border flex items-center justify-between gap-2'>
				<h2 className='font-semibold text-sm'>
					{M.title}
					{otherName ? ` · ${otherName}` : ''}
				</h2>
				<button
					type='button'
					onClick={onClose}
					className='text-xs text-muted-foreground hover:text-foreground'>
					<X className='w-4 h-4' />
				</button>
			</header>

			<div className='flex-1 overflow-y-auto px-4 py-3 space-y-2'>
				{isLoading ? (
					<div className='flex items-center gap-2 text-sm text-muted-foreground'>
						<Loader2 className='w-4 h-4 animate-spin' />
						…
					</div>
				) : messages.length === 0 ? (
					<p className='text-sm text-muted-foreground'>{M.empty}</p>
				) : (
					messages.map((message) => {
						const mine = message.senderId === user?.id;
						return (
							<div
								key={message.id}
								className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
								<div
									className={`max-w-[75%] rounded-2xl px-3 py-1.5 text-sm ${
										mine
											? 'bg-primary text-primary-foreground'
											: 'bg-secondary text-foreground'
									}`}>
									<p className='whitespace-pre-line'>{message.content}</p>
									<p
										className={`text-[10px] mt-0.5 ${
											mine ? 'text-primary-foreground/70' : 'text-muted-foreground'
										}`}>
										{formatDateTime(message.sentAt)}
									</p>
								</div>
							</div>
						);
					})
				)}
				<div ref={bottomRef} />
			</div>

			<div className='p-3 border-t border-border flex gap-2'>
				<Input
					value={text}
					onChange={(event) => setText(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === 'Enter' && text.trim() && !mutation.isPending) {
							mutation.mutate(text);
						}
					}}
					placeholder={M.placeholder}
					className='text-sm'
				/>
				<Button
					size='sm'
					disabled={!text.trim() || mutation.isPending}
					onClick={() => mutation.mutate(text)}>
					{mutation.isPending ? (
						<Loader2 className='w-3.5 h-3.5 animate-spin' />
					) : (
						<Send className='w-3.5 h-3.5' />
					)}
				</Button>
			</div>
		</section>
	);
}
