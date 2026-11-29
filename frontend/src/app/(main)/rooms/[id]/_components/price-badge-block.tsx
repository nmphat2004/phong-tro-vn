// SCR-ROOM-03 — huy hiệu giá hợp lý trên trang chi tiết phòng
// (FR-PRICE-004, BR-PRICE-009/010). Web KHÔNG tự đánh giá giá — backend trả nhãn.
'use client';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Info, TrendingDown, TrendingUp } from 'lucide-react';
import api from '@/lib/axios';
import { formatMoney } from '@/lib/money-format';
import { formatDate } from '@/lib/time-format';
import { PRICE_BADGE_MESSAGES as M } from '@/lib/messages/price-badge';

/** Huy hiệu trả từ `GET /rooms/:id/price-badge`. */
interface PriceBadge {
	level: string | null;
	label: string | null;
	sampleSize: number;
	estimatedPrice: string | null;
	minPrice: string | null;
	maxPrice: string | null;
	computedAt: string | null;
	modelVersion: string | null;
	disclaimer: string;
	hiddenReason: string | null;
}

const LEVEL_STYLES: Record<string, { className: string; icon: typeof TrendingDown }> =
	{
		low: {
			className: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
			icon: TrendingDown,
		},
		fair: {
			className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
			icon: BadgeCheck,
		},
		high: {
			className: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
			icon: TrendingUp,
		},
		very_high: {
			className: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
			icon: TrendingUp,
		},
	};

interface PriceBadgeBlockProps {
	roomId: string;
}

/**
 * REQ: `FR-PRICE-004`; `BR-PRICE-009` (kèm số mẫu + ngày tính + miễn trừ),
 * `BR-PRICE-010` (dưới 5 mẫu thì **không** hiện huy hiệu).
 *
 * Khi không đủ mẫu, web **nói rõ lý do** thay vì để khoảng trắng — người dùng
 * cần biết "hệ thống có dữ liệu nhưng chưa đủ", khác với "không có dữ liệu".
 */
export function PriceBadgeBlock({ roomId }: PriceBadgeBlockProps) {
	const { data, isLoading } = useQuery({
		queryKey: ['price-badge', roomId],
		queryFn: async () => {
			const res = await api.get<PriceBadge>(`/rooms/${roomId}/price-badge`);
			return res.data;
		},
		retry: false,
	});

	// Không có dữ liệu thì không chiếm chỗ trên trang
	if (isLoading || !data) return null;
	if (!data.level && !data.hiddenReason) return null;

	const style = data.level ? LEVEL_STYLES[data.level] : null;
	const Icon = style?.icon ?? Info;

	return (
		<div className='p-4 rounded-xl border border-border bg-card text-left'>
			<div className='flex flex-wrap items-center gap-2'>
				{data.level && style ? (
					<BadgeVariant className={style.className}>
						<Icon className='w-3.5 h-3.5' />
						{data.label}
					</BadgeVariant>
				) : (
					<span className='text-xs text-muted-foreground'>
						{data.hiddenReason}
					</span>
				)}
			</div>

			{/* BR-PRICE-009: số mẫu + ngày tính + câu miễn trừ, luôn cùng nhãn */}
			{data.level && (
				<p className='text-[11px] text-muted-foreground mt-2 leading-relaxed'>
					{M.basedOn} {data.sampleSize} {M.rooms}
					{data.computedAt ? ` · ${M.computedAt} ${formatDate(data.computedAt)}` : ''}
					{data.minPrice && data.maxPrice
						? ` · ${M.range} ${formatMoney(data.minPrice)} – ${formatMoney(data.maxPrice)}`
						: ''}
				</p>
			)}

			<p className='text-[11px] text-muted-foreground mt-1.5 italic'>
				{data.disclaimer}
			</p>
		</div>
	);
}

/** Badge nhỏ gọn, nhận className của mức giá. */
function BadgeVariant({
	className,
	children,
}: {
	className: string;
	children: React.ReactNode;
}) {
	return (
		<span
			className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${className}`}>
			{children}
		</span>
	);
}
