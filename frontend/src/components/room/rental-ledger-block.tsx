'use client';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Info, ShieldCheck } from 'lucide-react';
import {
	getRentalLedger,
	type RentalLedger,
} from '@/lib/api/review.api';
import { formatDate } from '@/lib/time-format';
import { RENTAL_LEDGER_MESSAGES as M } from '@/lib/messages/rental-ledger';

/**
 * Sổ xác minh "đã thuê" trên trang chi tiết tin (`ENG-020`, `SCR-ROOM-07`).
 *
 * **Vì sao cần:** mỗi đánh giá có huy hiệu "đã thuê", nhưng người tìm phòng không
 * biết **cả tin** đáng tin đến đâu — 10 đánh giá mà 0 có xác minh thì khác hẳn 10
 * đánh giá đều đã xác minh. Không có sổ này thì người đọc phải tự đếm huy hiệu.
 *
 * **Hiện số đếm, không hiện một điểm tổng hợp** (`ADR-012`): người đọc tự thấy
 * "3 đánh giá, 0 xác minh" đáng tin hơn một con số ẩn công thức.
 *
 * `BR-TRUST-002`: `CONTACTED` (chỉ nhắn tin) **không** phải đã thuê, nên hiện riêng
 * dòng "chưa xác minh" thay vì gộp vào tổng.
 */
export function RentalLedgerBlock({ roomId }: { roomId: string }) {
	const { data } = useQuery({
		queryKey: ['rental-ledger', roomId],
		queryFn: () => getRentalLedger(roomId),
	});

	// Tin chưa có đánh giá nào: không hiện khối, tránh một bảng toàn số 0
	if (!data || data.totalReviews === 0) return null;

	const verifiedRatio = data.verifiedReviews / data.totalReviews;

	return (
		<div className='p-4 rounded-xl border border-border bg-card'>
			<div className='flex items-start justify-between gap-3 mb-2'>
				<h3 className='font-semibold text-sm flex items-center gap-2'>
					<ShieldCheck className='w-4 h-4 text-primary' />
					{M.title}
				</h3>
				{data.verifiedReviews > 0 && (
					<span className='text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold'>
						{Math.round(verifiedRatio * 100)}% {M.verifiedSuffix}
					</span>
				)}
			</div>

			<ul className='space-y-1.5 text-xs'>
				<LedgerRow
					label={M.bothConfirmed}
					count={data.bothConfirmed}
					strong
				/>
				<LedgerRow
					label={M.landlordConfirmed}
					count={data.landlordConfirmed}
				/>
				<LedgerRow
					label={M.contactedOnly}
					count={data.contactedOnly}
					muted
				/>
			</ul>

			<p className='text-[11px] text-muted-foreground mt-2 flex items-start gap-1'>
				<Info className='w-3 h-3 mt-0.5 shrink-0' />
				<span>
					{M.summary
						.replace('{total}', String(data.totalReviews))
						.replace('{verified}', String(data.verifiedReviews))}
					{data.lastConfirmedAt &&
						` ${M.lastConfirmed.replace('{date}', formatDate(data.lastConfirmedAt))}`}
				</span>
			</p>

			{/* Nói rõ vì sao "chỉ nhắn tin" không phải đã thuê — người đọc hay hiểu nhầm */}
			{data.contactedOnly > 0 && (
				<p className='text-[11px] text-muted-foreground mt-1'>
					{M.contactedNote}
				</p>
			)}
		</div>
	);
}

function LedgerRow({
	label,
	count,
	strong,
	muted,
}: {
	label: string;
	count: number;
	strong?: boolean;
	muted?: boolean;
}) {
	return (
		<li
			className={`flex items-center justify-between ${
				muted ? 'text-muted-foreground' : ''
			}`}>
			<span className='flex items-center gap-1'>
				{strong && count > 0 && (
					<BadgeCheck className='w-3 h-3 text-primary' />
				)}
				{label}
			</span>
			<span className={strong ? 'font-bold text-primary' : 'font-semibold'}>
				{count}
			</span>
		</li>
	);
}

export type { RentalLedger };
