// SCR:ROOM-03 — thẻ chủ phòng ở cột phải: trạng thái online, hiện số, nhắn tin, lưu, báo xấu
'use client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/time-format';
import type { Room, User } from '@/types';
import { BadgeCheck, Flag, Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface RoomOwnerCardProps {
	room: Room;
	user: User | null;
	onlineUsers: string[];
	saved: boolean;
	isSaving: boolean;
	phoneRevealed: boolean;
	onRevealPhone: () => void;
	onToggleSaved: () => void;
	onReport: () => void;
}

/**
 * REQ: BR-DATA-004 (số điện thoại chỉ mở qua nút "Hiện số", không trả trần),
 * BR-ROOM-001 (chủ phòng xem tin của mình thấy nút quản lý/sửa thay vì liên hệ),
 * ADR-011 (nút báo xấu không hiện với admin).
 */
export function RoomOwnerCard({
	room,
	user,
	onlineUsers,
	saved,
	isSaving,
	phoneRevealed,
	onRevealPhone,
	onToggleSaved,
	onReport,
}: RoomOwnerCardProps) {
	const router = useRouter();
	const isOwner = Boolean(user && user.id === room.owner.id);

	const handleSave = () => {
		if (!user) {
			toast.error('Vui lòng đăng nhập để lưu phòng');
			router.push('/login');
			return;
		}
		onToggleSaved();
	};

	const handleChat = () => {
		if (!user) {
			toast.error('Vui lòng đăng nhập để nhắn tin với chủ phòng');
			router.push('/login');
			return;
		}
		router.push(`/chat?roomId=${room.id}`);
	};

	return (
		<div className='bg-card border border-border rounded-3xl p-8'>
			<div className='flex flex-col items-center text-center space-y-4 mb-8'>
				<div className='relative'>
					<Avatar className='w-24 h-24 border-4 border-white shadow-xl'>
						<AvatarImage src={room.owner.avatarUrl} />
						<AvatarFallback className='bg-linear-to-br from-blue-500 to-indigo-600 text-white text-3xl font-bold'>
							{room.owner.fullName?.charAt(0)}
						</AvatarFallback>
					</Avatar>
					{onlineUsers.includes(room.owner.id) ? (
						<div
							className='absolute bottom-1 right-1 w-6 h-6 bg-green-500 border-4 border-white rounded-full animate-pulse'
							title='Đang hoạt động'
						/>
					) : (
						<div
							className='absolute bottom-1 right-1 w-6 h-6 bg-slate-300 border-4 border-white rounded-full'
							title='Ngoại tuyến'
						/>
					)}
				</div>
				<div>
					<h3 className='text-xl font-bold'>{room.owner.fullName}</h3>
					{room.owner.isVerified && (
						<div className='flex items-center gap-1.5 mt-1'>
							<BadgeCheck className='w-4 h-4 text-green-500' />
							<span className='text-sm font-semibold text-green-600'>
								Môi giới xác thực
							</span>
						</div>
					)}
					<p className='text-xs text-muted-foreground mt-1'>
						Thành viên từ {formatDate(room.owner.createdAt)}
					</p>
				</div>
			</div>

			{isOwner ? (
				<div className='space-y-3'>
					<Link href='/dashboard' className='block'>
						<Button
							variant='default'
							className='w-full h-12 rounded-xl text-sm font-bold hover:bg-primary/90 transition-all'>
							QUẢN LÝ TIN ĐĂNG
						</Button>
					</Link>
					<Link href={`/post/${room.id}`} className='block'>
						<Button
							variant='outline'
							className='w-full h-12 rounded-xl text-sm font-bold border border-primary text-primary hover:bg-primary/5 transition-all'>
							CHỈNH SỬA PHÒNG
						</Button>
					</Link>
				</div>
			) : (
				<div className='space-y-2'>
					<div className='group relative overflow-hidden p-px rounded-xl border border-primary/20 bg-primary/5'>
						<div className='bg-card rounded-xl p-3 text-center'>
							{phoneRevealed ? (
								<p className='text-xl font-extrabold text-primary tracking-tighter'>
									{room.owner.phone}
								</p>
							) : (
								<button
									onClick={onRevealPhone}
									className='w-full text-sm font-bold text-primary cursor-pointer'>
									HIỆN SỐ ĐIỆN THOẠI
								</button>
							)}
						</div>
					</div>

					<Button
						variant='default'
						onClick={handleChat}
						className='w-full h-12 rounded-xl text-sm font-bold hover:bg-primary/90 transition-all gap-1.5'>
						<MessageCircle className='w-4 h-4' />
						NHẮN TIN NGAY
					</Button>

					<div className='pt-4 items-center justify-center flex gap-3'>
						<Button
							variant='ghost'
							className={`rounded-xl text-xs font-bold border transition-colors flex-1 ${
								saved
									? 'border-red-200 bg-red-50 text-red-600'
									: 'hover:bg-secondary'
							}`}
							disabled={isSaving}
							onClick={handleSave}>
							<Heart
								className={`w-4 h-4 mr-2 ${saved ? 'fill-red-500 text-red-500' : ''}`}
							/>
							{saved ? 'ĐÃ LƯU' : 'LƯU PHÒNG'}
						</Button>
						{user && user.id !== room.owner.id && user.role !== 'ADMIN' && (
							<Button
								variant='ghost'
								className='rounded-xl text-xs font-bold border hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors flex-1'
								onClick={onReport}>
								<Flag className='w-4 h-4 mr-2' />
								BÁO XẤU
							</Button>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
