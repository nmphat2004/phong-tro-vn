// SCR-ROOM-02 — danh sách tin đang hiện, kèm trạng thái tải và rỗng
// REQ: FR-ROOM-003 (danh sách + phân trang), FR-PRICE-004 (huy hiệu giá mỗi thẻ),
//      FR-REC-009 (`ENG-034`: chọn phòng để so sánh)
'use client';
import Link from 'next/link';
import { Search, Scale, X } from 'lucide-react';
import { toast } from 'sonner';
import RoomCard from '@/components/room/room-card';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_COMPARE } from '@/hooks/use-compare-selection';
import type { PriceBadge } from '@/lib/api/room.api';
import { COMPARE_MESSAGES as M } from '@/lib/messages/compare';
import type { Room } from '@/types';

interface CompareState {
	ids: string[];
	toggle: (id: string) => boolean;
	clear: () => void;
	isSelected: (id: string) => boolean;
}

interface RoomsResultListProps {
	rooms: Room[];
	isLoading: boolean;
	layout: 'grid' | 'list';
	/** Tra huy hiệu giá theo `roomId` — lấy từ MỘT request cho cả trang. */
	priceBadges?: Map<string, PriceBadge>;
	compare?: CompareState;
}

/**
 * REQ: `FR-ROOM-003`, `FR-REC-009`. Tách khỏi `page.tsx` khi file sát trần 500
 * dòng (`WEB-002`): ba trạng thái (đang tải / rỗng / có tin) chỉ phụ thuộc props.
 */
export function RoomsResultList({
	rooms,
	isLoading,
	layout,
	priceBadges,
	compare,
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
		<>
			<div
				className={
					layout === 'grid'
						? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
						: 'flex flex-col gap-4'
				}>
				{rooms.map((room) => (
					<div key={room.id} className='relative'>
						<RoomCard
							room={room}
							layout={layout}
							priceBadge={priceBadges?.get(room.id) ?? null}
						/>

						{/* Nút nằm NGOÀI `Link` của thẻ: lồng `button` trong `a` là
						    HTML không hợp lệ và bấm sẽ vừa chọn vừa mở tin. */}
						{compare && (
							<CompareToggle
								room={room}
								compare={compare}
							/>
						)}
					</div>
				))}
			</div>

			{compare && compare.ids.length > 0 && (
				<CompareBar ids={compare.ids} clear={compare.clear} />
			)}
		</>
	);
}

/** Nút bật/tắt chọn so sánh trên một thẻ. */
function CompareToggle({
	room,
	compare,
}: {
	room: Room;
	compare: CompareState;
}) {
	const selected = compare.isSelected(room.id);

	return (
		<button
			type='button'
			onClick={() => {
				// `toggle` trả `false` khi đã đủ 4 — nói rõ thay vì im lặng
				if (!compare.toggle(room.id)) toast.error(M.maxReached);
			}}
			aria-pressed={selected}
			className={`absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold shadow-sm transition-colors ${
				selected
					? 'bg-primary text-primary-foreground'
					: 'bg-card/95 text-foreground border border-border hover:bg-secondary'
			}`}>
			<Scale className='w-3 h-3' />
			{selected ? M.selectedForCompare : M.selectForCompare}
		</button>
	);
}

/**
 * Thanh dưới cùng: cho biết đang chọn gì và mở bảng so sánh (`FR-REC-009`).
 *
 * Hiện **số phòng đã chọn** chứ không chỉ nút "So sánh": người dùng cần biết mình
 * đang chọn mấy phòng trước khi bấm, vì bảng chỉ có nghĩa từ 2 phòng trở lên.
 */
function CompareBar({ ids, clear }: { ids: string[]; clear: () => void }) {
	if (ids.length === 0) return null;

	return (
		<div className='sticky bottom-4 z-20 mx-auto mt-6 flex w-fit max-w-full items-center gap-3 rounded-full border border-border bg-card px-4 py-2 shadow-lg'>
			<Scale className='w-4 h-4 text-primary shrink-0' />
			<span className='text-sm font-medium whitespace-nowrap'>
				{ids.length}/{MAX_COMPARE}
			</span>

			{ids.length < 2 ? (
				<span className='text-xs text-muted-foreground hidden sm:inline'>
					{M.selectHint}
				</span>
			) : (
				<Link
					href={`/compare?ids=${ids.join(',')}`}
					className='inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90'>
					{M.openCompare}
				</Link>
			)}

			<button
				type='button'
				onClick={clear}
				className='inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive'>
				<X className='w-3 h-3' />
				{M.clearCompare}
			</button>
		</div>
	);
}
