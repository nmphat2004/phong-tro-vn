// SCR-USER-02 — điểm uy tín chủ phòng trên trang chi tiết tin (FR-TRUST-003)
// REQ: BR-TRUST-004 (công thức công khai, hiện từng thành phần),
// BR-TRUST-005 (khiếu nại chưa kết luận không hạ điểm — backend lo),
// BR-TRUST-006 (dưới 3 mẫu thì KHÔNG hiện điểm, chỉ nói lý do),
// ADR-012 (điểm là thông tin tham khảo, máy không tự chặn tin)
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '@/lib/time-format';
import { getLandlordTrust } from '@/lib/api/trust.api';
import { TRUST_MESSAGES as M } from '@/lib/messages/trust';

interface LandlordTrustBlockProps {
	landlordId: string;
}

/** Ba mức hiển thị — cùng ngưỡng với thang điểm gian lận để không phải học hai thang. */
function levelOf(score: number): { label: string; className: string } {
	if (score >= 70) {
		return {
			label: M.levelHigh,
			className: 'bg-emerald-500/10 text-emerald-600',
		};
	}
	if (score >= 40) {
		return {
			label: M.levelMedium,
			className: 'bg-amber-500/10 text-amber-600',
		};
	}
	return { label: M.levelLow, className: 'bg-rose-500/10 text-rose-600' };
}

/**
 * REQ: `FR-TRUST-003`, `SCR-USER-02`. Điểm uy tín đã tính ở job đêm nhưng
 * **không có màn nào hiện** — người thuê không thấy được, nên công sức tính
 * không ai dùng.
 *
 * `BR-TRUST-006`: dưới 3 mẫu thì **không hiện số**, chỉ nói lý do. Hiện điểm từ
 * 2 đánh giá là một đánh giá xấu làm điểm nhảy 50% — người xem hiểu sai hoàn toàn.
 */
export function LandlordTrustBlock({ landlordId }: LandlordTrustBlockProps) {
	const [open, setOpen] = useState(false);

	const { data, isLoading, isError } = useQuery({
		queryKey: ['landlord-trust', landlordId],
		queryFn: () => getLandlordTrust(landlordId),
		retry: false,
		staleTime: 5 * 60 * 1000,
	});

	// Không có điểm để hiện thì không chiếm chỗ trên trang
	if (isLoading) return null;
	if (isError || !data) {
		return (
			<section className='p-4 rounded-xl border border-border bg-card'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground'>
					{M.title}
				</p>
				<p className='text-sm text-muted-foreground mt-1'>{M.loadFailed}</p>
			</section>
		);
	}

	// `BR-TRUST-006`: thiếu mẫu thì nói lý do, KHÔNG hiện số
	if (data.insufficientData || data.score === undefined) {
		return (
			<section className='p-4 rounded-xl border border-border bg-card'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
					<ShieldCheck className='w-3.5 h-3.5' />
					{M.title}
				</p>
				<p className='text-sm text-muted-foreground mt-1'>{M.insufficient}</p>
			</section>
		);
	}

	const level = levelOf(data.score);

	return (
		<section className='p-4 rounded-xl border border-border bg-card'>
			<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
				<ShieldCheck className='w-3.5 h-3.5' />
				{M.title}
			</p>

			<div className='flex items-baseline gap-2 mt-1'>
				<span className='text-2xl font-extrabold text-primary'>
					{Math.round(data.score)}
				</span>
				<span className='text-xs text-muted-foreground'>{M.scoreSuffix}</span>
				<span
					className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${level.className}`}>
					{level.label}
				</span>
			</div>

			<p className='text-[11px] text-muted-foreground mt-1'>{M.hint}</p>

			<div className='flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground mt-2'>
				<span>
					{M.sampleLabel}: <strong>{data.sampleSize}</strong>
				</span>
				{data.computedAt && (
					<span>
						{M.computedAt}: {formatDateTime(data.computedAt)}
					</span>
				)}
			</div>

			{/* `BR-TRUST-004`: công thức công khai — hiện từng thành phần, không
			    bắt người dùng tin một con số bí ẩn */}
			{data.components && data.components.length > 0 && (
				<div className='mt-2'>
					<button
						type='button'
						onClick={() => setOpen((value) => !value)}
						className='flex items-center gap-1 text-[11px] font-semibold text-primary'>
						{M.detailsToggle}
						{open ? (
							<ChevronUp className='w-3 h-3' />
						) : (
							<ChevronDown className='w-3 h-3' />
						)}
					</button>

					{open && (
						<ul className='mt-2 space-y-1'>
							{data.components.map((component) => (
								<li
									key={component.key}
									className='flex items-baseline justify-between gap-2 text-[11px]'>
									<span className='text-muted-foreground'>
										{component.label}
									</span>
									<span className='shrink-0 text-foreground'>
										{Math.round(component.ratio * 100)}%
										<span className='text-muted-foreground'>
											{' '}
											· {M.componentWeight} {component.weight}
										</span>
									</span>
								</li>
							))}
						</ul>
					)}
				</div>
			)}
		</section>
	);
}
