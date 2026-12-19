// SCR:ROOM-03 — thanh liên hệ cố định ở đáy màn hình cho điện thoại
'use client';
import { Button } from '@/components/ui/button';
import type { Room } from '@/types';
import { Heart, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface RoomMobileActionBarProps {
	room: Room;
	/** Người xem có phải chủ tin không (chủ thấy nút quản lý/sửa). */
	isOwner: boolean;
	/** Đã đăng nhập chưa — nút lưu cần tài khoản. */
	isLoggedIn: boolean;
	saved: boolean;
	isSaving: boolean;
	phoneRevealed: boolean;
	onRevealPhone: () => void;
	onToggleSaved: () => void;
}

/**
 * REQ: BR-DATA-004 (số điện thoại hai bước: hiện số rồi mới gọi được),
 * BR-ROOM-001 (chủ tin thấy nút quản lý thay vì liên hệ).
 */
export function RoomMobileActionBar({
	room,
	isOwner,
	isLoggedIn,
	saved,
	isSaving,
	phoneRevealed,
	onRevealPhone,
	onToggleSaved,
}: RoomMobileActionBarProps) {
	const router = useRouter();

	const handleSave = () => {
		if (!isLoggedIn) {
			toast.error('Vui lòng đăng nhập để lưu phòng');
			router.push('/login');
			return;
		}
		onToggleSaved();
	};

	const handleChat = () => {
		if (!isLoggedIn) {
			toast.error('Vui lòng đăng nhập để nhắn tin với chủ phòng');
			router.push('/login');
			return;
		}
		router.push(`/chat?roomId=${room.id}`);
	};

	if (isOwner) {
		return (
			<div className='fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border p-3 flex gap-3 shadow-xl md:hidden'>
				<Link href='/dashboard' className='flex-1'>
					<Button className='w-full h-11 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white'>
						QUẢN LÝ TIN
					</Button>
				</Link>
				<Link href={`/post/${room.id}`} className='flex-1'>
					<Button
						variant='outline'
						className='w-full h-11 rounded-xl text-xs font-bold border border-primary text-primary bg-background hover:bg-primary/5'>
						SỬA TIN
					</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className='fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border px-4 py-3 flex items-center justify-between gap-3 shadow-xl md:hidden'>
			<Button
				variant='outline'
				size='icon'
				className={`h-11 w-11 rounded-xl border shrink-0 ${
					saved ? 'border-red-200 bg-red-50 text-red-600' : ''
				}`}
				disabled={isSaving}
				onClick={handleSave}>
				<Heart
					className={`w-5 h-5 ${saved ? 'fill-red-500 text-red-500' : ''}`}
				/>
			</Button>

			<div className='flex-1 flex gap-2'>
				<Button
					variant='outline'
					onClick={() => {
						if (!phoneRevealed) {
							onRevealPhone();
						} else {
							window.location.href = `tel:${room.owner.phone}`;
						}
					}}
					className='flex-1 h-11 rounded-xl text-xs font-bold border-primary text-primary bg-background hover:bg-primary/5'>
					{phoneRevealed ? room.owner.phone : 'GỌI ĐIỆN'}
				</Button>

				<Button
					onClick={handleChat}
					className='flex-1 h-11 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white gap-1.5'>
					<MessageCircle className='w-4 h-4 font-bold' />
					NHẮN TIN
				</Button>
			</div>
		</div>
	);
}
