// SCR-MONEY-03 — biên bản nhận phòng trong trang hợp đồng (FR-LEASE-002)
// REQ: BR-LEASE-005 (chỉ biên bản CẢ HAI bên xác nhận mới làm căn cứ trừ cọc)
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Camera, Check, ClipboardCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import {
	confirmMoveIn,
	getMoveIn,
	type MoveInItem,
} from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

const CONDITION_LABELS: Record<MoveInItem['condition'], string> = {
	GOOD: M.conditionGood,
	MINOR_WEAR: M.conditionMinorWear,
	DAMAGED: M.conditionDamaged,
};

const CONDITION_STYLES: Record<MoveInItem['condition'], string> = {
	GOOD: 'bg-emerald-500/10 text-emerald-600',
	MINOR_WEAR: 'bg-amber-500/10 text-amber-600',
	DAMAGED: 'bg-rose-500/10 text-rose-600',
};

interface MoveInReportBlockProps {
	leaseId: string;
	isLandlord: boolean;
}

/**
 * REQ: `FR-LEASE-002`. Hiện biên bản nhận phòng và cho mỗi bên **tự xác nhận**.
 *
 * `BR-LEASE-005`: chỉ khi **cả hai** xác nhận thì biên bản mới dùng được làm căn
 * cứ trừ cọc — web nói rõ điều này thay vì để người dùng tự đoán.
 */
export function MoveInReportBlock({
	leaseId,
	isLandlord,
}: MoveInReportBlockProps) {
	const queryClient = useQueryClient();

	const { data } = useQuery({
		queryKey: ['move-in', leaseId],
		queryFn: () => getMoveIn(leaseId),
	});

	const mutation = useMutation({
		mutationFn: (reportId: string) => confirmMoveIn(reportId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['move-in', leaseId] });
			toast.success(M.moveInConfirmed);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? 'Không xác nhận được';
			toast.error(message);
		},
	});

	// Chưa có biên bản thì không chiếm chỗ trên trang
	if (!data?.report) return null;

	const report = data.report;
	const mySign = isLandlord
		? report.landlordConfirmedAt
		: report.renterConfirmedAt;

	return (
		<section className='p-5 rounded-2xl border border-border bg-card'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<h2 className='font-bold flex items-center gap-2'>
					<ClipboardCheck className='w-4 h-4' />
					{M.moveInTitle}
				</h2>
				<span
					className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
						data.complete
							? 'bg-emerald-500/10 text-emerald-600'
							: 'bg-amber-500/10 text-amber-600'
					}`}>
					{data.complete ? M.moveInComplete : M.moveInWaiting}
				</span>
			</div>

			{/* Chỉ số đầu kỳ — mốc so sánh khi trả phòng */}
			{(report.electricityReading || report.waterReading) && (
				<div className='flex flex-wrap gap-x-4 gap-y-1 text-sm mb-3'>
					{report.electricityReading && (
						<span className='text-muted-foreground'>
							Điện đầu kỳ:{' '}
							<strong className='text-foreground'>
								{report.electricityReading} kWh
							</strong>
						</span>
					)}
					{report.waterReading && (
						<span className='text-muted-foreground'>
							Nước đầu kỳ:{' '}
							<strong className='text-foreground'>
								{report.waterReading} m³
							</strong>
						</span>
					)}
				</div>
			)}

			<ul className='space-y-1.5'>
				{report.items.map((item) => (
					<li
						key={item.id ?? item.area}
						className='flex items-start justify-between gap-3 text-sm'>
						<div className='min-w-0'>
							<p className='font-medium'>{item.area}</p>
							{item.note && (
								<p className='text-[11px] text-muted-foreground'>{item.note}</p>
							)}
						</div>
						<div className='flex items-center gap-2 shrink-0'>
							{/* REQ: BR-LEASE-009 — hư hỏng phải có ảnh */}
							{item.imageUrls.length > 0 && (
								<span className='flex items-center gap-0.5 text-[11px] text-muted-foreground'>
									<Camera className='w-3 h-3' />
									{item.imageUrls.length}
								</span>
							)}
							<span
								className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
									CONDITION_STYLES[item.condition]
								}`}>
								{CONDITION_LABELS[item.condition]}
							</span>
						</div>
					</li>
				))}
			</ul>

			{!data.complete && (
				<div className='pt-3 mt-3 border-t border-border/50'>
					{mySign ? (
						<p className='text-[11px] text-muted-foreground'>
							{M.moveInWaiting}
						</p>
					) : (
						<Button
							size='sm'
							disabled={mutation.isPending}
							onClick={() => mutation.mutate(report.id)}>
							{mutation.isPending ? (
								<>
									<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
									…
								</>
							) : (
								<>
									<Check className='w-3.5 h-3.5 mr-2' />
									{M.moveInConfirm}
								</>
							)}
						</Button>
					)}
				</div>
			)}
		</section>
	);
}

/** Hiển thị tiền cọc của hợp đồng — dùng chung cho khối tất toán. */
export function depositLabel(deposit: string): string {
	return formatMoney(deposit);
}
