// SCR-ROOM-02 — danh sách tin đang hiện, kèm trạng thái tải và rỗng
// REQ: FR-ROOM-003 (danh sách + phân trang), FR-PRICE-004 (huy hiệu giá mỗi thẻ)
'use client';
import { Search } from 'lucide-react';
import RoomCard from '@/components/room/room-card';
import { Skeleton } from '@/components/ui/skeleton';
import type { PriceBadge } from '@/lib/api/room.api';
import type { Room } from '@/types';

interface RoomsResultListProps {
	rooms: Room[];
	isLoading: boolean;
	layout: 'grid' | 'list';
	/** Tra huy hiệu giá theo `roomId` — lấy từ MỘT request cho cả trang. */
	priceBadges?: Map<string, PriceBadge>;
}

/**
 * REQ: `FR-ROOM-003`. Tách khỏi `page.tsx` khi file sát trần 500 dòng
 * (`WEB-002`): phần này là ba trạng thái (đang tải / rỗng / có tin) chỉ phụ
 * thuộc props, không cần state của trang.
 */
export function RoomsResultList({
	rooms,
	isLoading,
	layout,
	priceBadges,
}: RoomsResultListProps) {
	if (isLoading) {
		return (
			<div className='grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
				{Array.from({ length: 8 }).map((_, index) => (
					<div key={index} className='overflow-hidden rounded-xl border'>
						<Skeleton className='h-48 w-full' />
						<div className='space-y-2 p-4'>
							<Skeleton className='h-4 w-3/4' />
							<Skeleton className='h-3 w-full' />
							<Skeleton className='h-5 w-1/2' />
						</div>
					</div>
				))}
			</div>
		);
	}

	if (rooms.length === 0) {
		return (
			<div className='py-20 text-center text-muted-foreground'>
				<Search className='mx-auto mb-3 h-12 w-12 opacity-30' />
				<p className='text-lg'>Không tìm thấy phòng phù hợp</p>
				<p className='mt-1 text-sm'>Thử thay đổi bộ lọc tìm kiếm</p>
			</div>
		);
	}

	return (
		<div
			className={
				layout === 'grid'
					? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
					: 'flex flex-col gap-4'
			}>
			{rooms.map((room) => (
				<RoomCard
					room={room}
					key={room.id}
					layout={layout}
					priceBadge={priceBadges?.get(room.id) ?? null}
				/>
			))}
		</div>
	);
}
