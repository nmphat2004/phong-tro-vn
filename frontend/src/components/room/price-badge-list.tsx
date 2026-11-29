// SCR-ROOM-02 — huy hiệu giá hợp lý trên thẻ tin trong danh sách (FR-PRICE-004)
// REQ: BR-PRICE-009 (kèm số mẫu + câu miễn trừ), BR-PRICE-010 (dưới 5 mẫu thì
// KHÔNG hiện nhãn), ADR-012 (đây là thông tin tham khảo, không tự chặn tin)
'use client';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { getPriceBadges, type PriceBadge } from '@/lib/api/room.api';
import { PRICE_BADGE_MESSAGES as M } from '@/lib/messages/price-badge';

/** Ba mức có nhãn hiển thị trên thẻ — cùng bảng màu với khối ở trang chi tiết. */
const BADGE_STYLES: Record<
	string,
	{ className: string; icon: typeof TrendingDown }
> = {
	low: { className: 'bg-sky-500/10 text-sky-600', icon: TrendingDown },
	fair: { className: 'bg-emerald-500/10 text-emerald-600', icon: BadgeCheck },
	high: { className: 'bg-amber-500/10 text-amber-600', icon: TrendingUp },
	very_high: { className: 'bg-rose-500/10 text-rose-600', icon: TrendingUp },
};

interface PriceBadgeListProps {
	roomIds: string[];
}

/**
 * REQ: `FR-PRICE-004`, `ENG-026`. Huy hiệu giá trước đây chỉ có ở trang chi tiết,
 * nên người thuê phải mở **từng tin** mới biết giá có hợp lý không — đúng lúc họ
 * cần biết nhất là khi đang lướt danh sách.
 *
 * Gọi **một** request cho cả trang (`/rooms/price-badges?ids=…`), không gọi 12
 * lần. `BR-PRICE-010`: tin dưới 5 mẫu có `level: null` — web **không hiện gì**,
 * không hiện "chưa đủ dữ liệu" cho từng thẻ (sẽ rối mắt và không có ích).
 */
export function PriceBadgeList({ roomIds }: PriceBadgeListProps) {
	const { data } = useQuery({
		queryKey: ['price-badges', roomIds],
		queryFn: () => getPriceBadges(roomIds),
		enabled: roomIds.length > 0,
		retry: false,
		staleTime: 10 * 60 * 1000,
	});

	if (!data) return null;

	// Chỉ giữ tin có nhãn thật (đủ mẫu)
	const withBadge = data.filter((badge) => badge.level !== null);
	if (withBadge.length === 0) return null;

	return (
		<div className='flex flex-wrap items-center gap-1.5'>
			{withBadge.map((badge) => (
				<PriceBadgeChip key={badge.roomId} badge={badge} />
			))}
		</div>
	);
}

/**
 * Một huy hiệu. Tách riêng để lấy đúng style theo `level` và để `room-card` dùng
 * lại mà **không** tự gọi API (danh sách gọi một lần cho cả trang).
 */
export function PriceBadgeChip({ badge }: { badge: PriceBadge }) {
	const style = BADGE_STYLES[badge.level as string];
	if (!style) return null;

	const Icon = style.icon;

	return (
		<span
			className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${style.className}`}
			// `BR-PRICE-009`: nói rõ đây là ước lượng và kèm số mẫu — không để
			// người dùng tưởng đây là giá do hệ thống định ra.
			title={`${badge.label ?? ''} · ${M.samplePrefix} ${badge.sampleSize}. ${M.disclaimerNote}`}>
			<Icon className='w-3 h-3' />
			{badge.label}
		</span>
	);
}
