// SCR-ROOM-09 — trang so sánh phòng (FR-REC-009)
// REQ: BR-REC-005 — không so tin đã ẩn/xoá; phải BÁO RÕ phòng nào không còn.
'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Scale } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/money-format';
import { getComparison, type CompareResult } from '@/lib/api/room.api';
import { COMPARE_MESSAGES as M } from '@/lib/messages/compare';

/** Đọc danh sách id đã chọn từ URL (`?ids=a,b,c`). */
function readIds(ids: string | null): string[] {
	if (!ids) return [];
	return ids.split(',').map((id) => id.trim()).filter(Boolean);
}

/**
 * REQ: `FR-REC-009`. Trước đây người thuê mở 8 tab và tự nhớ giá/diện tích/tiện
 * nghi. Bảng này đặt chúng cạnh nhau.
 *
 * **Web không tự tính gì** — mọi số (kể cả tổng chi phí và số phút đi làm) do
 * backend trả, để bảng so sánh và trang chi tiết phòng luôn khớp nhau.
 */
export default function ComparePage() {
	// Next.js 16: `useSearchParams` thay cho prop `searchParams` (là Promise ở
	// server component, không dùng được trong client component).
	const searchParams = useSearchParams();
	const ids = useMemo(
		() => readIds(searchParams.get('ids')),
		[searchParams],
	);

	const { data, isLoading } = useQuery({
		queryKey: ['compare', ids],
		queryFn: () => getComparison(ids),
		enabled: ids.length > 0,
	});

	if (ids.length === 0) {
		return (
			<div className='container mx-auto px-4 py-12 text-center'>
				<Scale className='w-10 h-10 mx-auto mb-3 text-muted-foreground' />
				<h1 className='text-xl font-bold mb-1'>{M.title}</h1>
				<p className='text-sm text-muted-foreground'>{M.empty}</p>
				<p className='text-xs text-muted-foreground mt-1'>{M.emptyHint}</p>
			</div>
		);
	}

	if (isLoading) {
		return (
			<div className='container mx-auto px-4 py-8'>
				<Skeleton className='h-8 w-48 mb-6' />
				<Skeleton className='h-64 w-full' />
			</div>
		);
	}

	if (!data || data.rooms.length === 0) {
		return (
			<div className='container mx-auto px-4 py-12 text-center'>
				<h1 className='text-xl font-bold mb-2'>{M.title}</h1>
				<p className='text-sm text-muted-foreground'>
					{M.missingPrefix} {data?.missingIds.join(', ') || ids.join(', ')}
				</p>
				<p className='text-xs text-muted-foreground mt-1'>{M.missingHint}</p>
			</div>
		);
	}

	return (
		<div className='container mx-auto px-4 py-8'>
			<h1 className='text-2xl font-extrabold mb-1'>{M.title}</h1>

			{/* BR-REC-005: báo rõ phòng không còn, kèm lý do */}
			{data.missingIds.length > 0 && (
				<p className='flex items-start gap-1.5 text-[12px] text-amber-600 mb-2'>
					<AlertCircle className='w-3.5 h-3.5 shrink-0 mt-0.5' />
					<span>
						{M.missingPrefix} {data.missingIds.join(', ')}. {M.missingHint}
					</span>
				</p>
			)}

			{data.overflowIds.length > 0 && (
				<p className='text-[12px] text-amber-600 mb-2'>
					{M.overflowPrefix} {data.overflowIds.join(', ')}
				</p>
			)}

			<CompareTable data={data} />
		</div>
	);
}

/** Bảng so sánh — mỗi dòng một tiêu chí, mỗi cột một phòng. */
function CompareTable({ data }: { data: CompareResult }) {
	const rooms = data.rooms;

	/**
	 * `ENG-034`: đánh dấu **ô tốt nhất** mỗi dòng — nhưng chỉ ở dòng có chiều tốt
	 * rõ ràng (giá rẻ hơn, diện tích lớn hơn, điểm cao hơn).
	 *
	 * **Vì sao chỉ những dòng đó:** "tiền cọc thấp nhất" hay "tầng nào tốt nhất"
	 * không có câu trả lời chung — tầng 1 tiện đi lại, tầng cao yên tĩnh hơn.
	 * Đánh dấu ở những dòng đó là nói dối rằng máy biết cái nào tốt cho **bạn**.
	 *
	 * Trả về `null` khi mọi giá trị bằng nhau (không có ai tốt hơn) hoặc khi
	 * không có số để so — tránh tô sáng một ô vô nghĩa.
	 */
	const bestIndex = (
		values: (number | null)[],
		direction: 'min' | 'max'
	): number | null => {
		const numeric = values.filter((value): value is number => value !== null);
		if (numeric.length < 2) return null;
		const best =
			direction === 'min' ? Math.min(...numeric) : Math.max(...numeric);
		// Mọi giá trị bằng nhau thì không có "tốt nhất"
		if (numeric.every((value) => value === best)) return null;
		return values.findIndex((value) => value === best);
	};

	const cheapest = bestIndex(
		rooms.map((room) => Number(room.price)),
		'min'
	);
	const biggest = bestIndex(
		rooms.map((room) => room.area ?? null),
		'max'
	);
	const bestRated = bestIndex(
		rooms.map((room) => (room.reviewCount > 0 ? room.avgRating : null)),
		'max'
	);

	return (
		<div className='overflow-x-auto'>
			<table className='w-full border-collapse text-sm'>
				<thead>
					<tr>
						<th className='text-left p-2 border-b border-border w-40' />
						{rooms.map((room) => (
							<th
								key={room.roomId}
								className='text-left p-2 border-b border-border min-w-40'>
								<Link
									href={`/rooms/${room.roomId}`}
									className='font-bold hover:text-primary line-clamp-2'>
									{room.title}
								</Link>
								{room.district && (
									<span className='block text-[11px] font-normal text-muted-foreground'>
										{room.district}
									</span>
								)}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					<Row label={M.rowPrice}>
						{rooms.map((room, index) => (
							<Cell key={room.roomId} strong best={index === cheapest}>
								{formatMoney(room.price)}
							</Cell>
						))}
					</Row>
					<Row label={M.rowDeposit}>
						{rooms.map((room) => (
							<Cell key={room.roomId}>{formatMoney(room.deposit)}</Cell>
						))}
					</Row>
					<Row label={M.rowMonthly}>
						{rooms.map((room) => (
							<Cell key={room.roomId} strong>
								{room.monthlyCostMedium
									? formatMoney(room.monthlyCostMedium)
									: M.notDeclared}
							</Cell>
						))}
					</Row>
					<Row label={M.rowArea}>
						{rooms.map((room, index) => (
							<Cell key={room.roomId} best={index === biggest}>
								{room.area ? `${room.area} m²` : M.notAvailable}
							</Cell>
						))}
					</Row>
					<Row label={M.rowFloor}>
						{rooms.map((room) => (
							<Cell key={room.roomId}>
								{room.floor !== null
									? `${room.floor} ${M.floorSuffix}`
									: M.notAvailable}
							</Cell>
						))}
					</Row>
					<Row label={M.rowRating}>
						{rooms.map((room, index) => (
							<Cell key={room.roomId} best={index === bestRated}>
								{room.reviewCount > 0
									? `${room.avgRating.toFixed(1)} (${room.reviewCount} ${M.reviewSuffix})`
									: M.notAvailable}
							</Cell>
						))}
					</Row>
					<Row label={M.rowCommute}>
						{rooms.map((room) => (
							<Cell key={room.roomId}>
								{room.commuteMinutes !== null
									? `khoảng ${room.commuteMinutes} phút`
									: M.notAvailable}
							</Cell>
						))}
					</Row>
					<Row label={M.rowAmenities}>
						{rooms.map((room) => (
							<Cell key={room.roomId}>
								{room.amenities.length > 0
									? room.amenities.join(', ')
									: M.notAvailable}
							</Cell>
						))}
					</Row>
				</tbody>
			</table>
		</div>
	);
}

function Row({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<tr className='border-b border-border/40'>
			<td className='p-2 text-muted-foreground font-medium align-top'>
				{label}
			</td>
			{children}
		</tr>
	);
}

/**
 * Một ô trong bảng.
 *
 * `best` (`ENG-034`): tô nhẹ ô tốt nhất của dòng. Cố ý **nhạt** — đây là gợi ý
 * để mắt dừng lại, không phải kết luận. Dùng `bg` + `text` theo token để vẫn đọc
 * được ở chế độ tối.
 */
function Cell({
	children,
	strong,
	best,
}: {
	children: React.ReactNode;
	strong?: boolean;
	best?: boolean;
}) {
	return (
		<td
			className={`p-2 align-top ${strong ? 'font-semibold' : ''} ${
				best ? 'bg-primary/5 text-primary font-semibold' : ''
			}`}>
			{children}
			{best && (
				<span className='ml-1 text-[10px] font-normal text-primary'>
					{M.bestMark}
				</span>
			)}
		</td>
	);
}
