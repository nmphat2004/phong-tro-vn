// SCR-REC-03 — trang tìm người ở ghép (FR-REC-007)
// REQ: BR-REC-001 (chỉ người đã đăng nhập; chỉ mở khi cả hai cùng quan tâm).
'use client';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { RoommateFinder } from '@/components/room/roommate-finder';
import { ROOMMATE_MESSAGES as M } from '@/lib/messages/roommate';

export default function RoommatesPage() {
	const { user, isLoading } = useAuthStore();

	if (isLoading) return null;

	// BR-REC-001: không hiện gì cho người chưa đăng nhập
	if (!user) {
		return (
			<div className='container mx-auto px-4 py-16 text-center max-w-md'>
				<Users className='w-10 h-10 mx-auto mb-3 text-muted-foreground' />
				<h1 className='text-xl font-bold mb-2'>{M.title}</h1>
				<p className='text-sm text-muted-foreground mb-4'>
					Bạn cần đăng nhập để tìm người ở ghép.
				</p>
				<Link
					href='/login'
					className='inline-block px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold'>
					Đăng nhập
				</Link>
			</div>
		);
	}

	return (
		<div className='container mx-auto px-4 py-8 max-w-3xl'>
			<h1 className='text-2xl font-extrabold mb-1'>{M.title}</h1>
			<p className='text-sm text-muted-foreground mb-5'>{M.subtitle}</p>
			<RoommateFinder />
		</div>
	);
}
