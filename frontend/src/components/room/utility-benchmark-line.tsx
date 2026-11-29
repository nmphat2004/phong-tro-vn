// SCR-ROOM-08 — so sánh đơn giá điện/nước với mặt bằng quận
// (FR-MONEY-003, BR-MONEY-011: dưới 30 hộ thì không công bố số).
'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Info, TrendingDown, TrendingUp } from 'lucide-react';
import { formatMoney } from '@/lib/money-format';
import { getUtilityBenchmark } from '@/lib/api/room.api';
import { UTILITY_BENCHMARK_MESSAGES as M } from '@/lib/messages/utility-benchmark';

interface UtilityBenchmarkLineProps {
	/** Tên quận lấy từ địa chỉ tin. */
	district?: string | null;
	/** Đơn giá điện của tin (đ/kWh), `null` nếu tin không khai. */
	electricity?: string | null;
	water?: string | null;
}

/**
 * REQ: `FR-MONEY-003`. Chủ thu 4.500 đ/kWh mà không ai biết mặt bằng là 3.800 —
 * người thuê bị thu cao mà không có căn cứ. Dòng này đưa căn cứ đó.
 *
 * `BR-MONEY-011`: khi chưa đủ 30 hộ, web hiện **lý do** thay vì số — công bố
 * mặt bằng từ 12 hộ là nói dối về độ chắc chắn.
 */
export function UtilityBenchmarkLine({
	district,
	electricity,
	water,
}: UtilityBenchmarkLineProps) {
	// Không có quận thì không so sánh được
	if (!district) return null;

	return (
		<div className='pt-3 mt-3 border-t border-border/50 space-y-2'>
			<p className='text-[11px] font-bold uppercase tracking-wider text-muted-foreground'>
				{M.title} {district}
			</p>
			<BenchmarkRow
				district={district}
				kind='ELECTRICITY'
				price={electricity ?? null}
			/>
			<BenchmarkRow district={district} kind='WATER' price={water ?? null} />

			{/* REQ: FR-MONEY-003 — lối vào màn mặt bằng đầy đủ (`SCR-ANALYTICS-04`).
			    Dòng trên chỉ tóm tắt; màn riêng cho xem cả quận và tự kiểm đơn giá.
			    Không có link này thì màn `/prices/[district]` không ai mở được. */}
			<Link
				href={`/prices/${encodeURIComponent(district)}`}
				className='inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline'>
				{M.seeDistrictPage}
			</Link>
		</div>
	);
}

/** Một dòng so sánh cho một loại đơn giá. */
function BenchmarkRow({
	district,
	kind,
	price,
}: {
	district: string;
	kind: 'ELECTRICITY' | 'WATER';
	price: string | null;
}) {
	const { data } = useQuery({
		queryKey: ['benchmark', district, kind, price],
		queryFn: () => getUtilityBenchmark(district, kind, price ?? undefined),
		retry: false,
	});

	if (!data) return null;

	// Chưa đủ mẫu: nói rõ lý do, KHÔNG hiện số (BR-MONEY-011)
	if (!data.published) {
		return (
			<p className='flex items-start gap-1.5 text-[11px] text-muted-foreground'>
				<Info className='w-3 h-3 shrink-0 mt-0.5' />
				<span>
					{data.kindLabel}: {data.hiddenReason}
				</span>
			</p>
		);
	}

	const Icon =
		data.position === 'ABOVE'
			? TrendingUp
			: data.position === 'BELOW'
				? TrendingDown
				: Info;

	const tone =
		data.position === 'ABOVE'
			? 'text-rose-600'
			: data.position === 'BELOW'
				? 'text-sky-600'
				: 'text-muted-foreground';

	return (
		<div className='space-y-0.5'>
			<div className='flex items-baseline justify-between gap-3 text-sm'>
				<span className='text-muted-foreground'>{data.kindLabel}</span>
				<span className='font-semibold whitespace-nowrap'>
					{formatMoney(data.median!)}
					{data.unitLabel}
				</span>
			</div>
			<p className={`flex items-start gap-1.5 text-[11px] ${tone}`}>
				<Icon className='w-3 h-3 shrink-0 mt-0.5' />
				<span>
					{/* Số mẫu + khoảng phổ biến: căn cứ để người đọc tự đánh giá */}
					{M.basedOn} {data.sampleSize} {M.households} · {M.range}{' '}
					{formatMoney(data.p25!)}–{formatMoney(data.p75!)}
					{data.unitLabel}
					{data.explanation ? ` · ${data.explanation}` : ''}
				</span>
			</p>
		</div>
	);
}
