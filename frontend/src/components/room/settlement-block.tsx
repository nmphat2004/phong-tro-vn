// SCR-MONEY-05 — bản tất toán trả phòng (FR-LEASE-005)
// REQ: BR-LEASE-003 (không trả số âm), BR-LEASE-013 (còn khiếu nại mở thì chưa chốt)
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Loader2, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import {
	confirmSettlement,
	getSettlement,
} from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

interface SettlementBlockProps {
	leaseId: string;
	isLandlord: boolean;
}

/** Một dòng "nhãn — số tiền". */
function AmountRow({
	label,
	value,
	emphasis,
}: {
	label: string;
	value: string;
	emphasis?: boolean;
}) {
	return (
		<div className='flex items-baseline justify-between gap-4'>
			<span className={emphasis ? 'text-sm font-bold' : 'text-sm text-muted-foreground'}>
				{label}
			</span>
			<span
				className={
					emphasis
						? 'text-base font-extrabold text-primary whitespace-nowrap'
						: 'text-sm font-semibold whitespace-nowrap'
				}>
				{formatMoney(value)}
			</span>
		</div>
	);
}

/**
 * REQ: `FR-LEASE-005`. Hiện bản tất toán và cho mỗi bên tự xác nhận.
 *
 * `BR-LEASE-003`: số trả lại **không bao giờ âm** — backend đã tính; web chỉ
 * hiển thị. `BR-LEASE-013`: còn khiếu nại mở thì backend từ chối, web hiện
 * thông điệp đó nguyên văn thay vì nuốt.
 */
export function SettlementBlock({ leaseId, isLandlord }: SettlementBlockProps) {
	const queryClient = useQueryClient();

	const { data } = useQuery({
		queryKey: ['settlement', leaseId],
		queryFn: () => getSettlement(leaseId),
	});

	const mutation = useMutation({
		mutationFn: (settlementId: string) => confirmSettlement(settlementId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['settlement', leaseId] });
			toast.success(M.settleConfirmed);
		},
		onError: (error: unknown) => {
			// BR-LEASE-013: backend trả thông điệp về khiếu nại mở, hiện nguyên văn
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? 'Không xác nhận được';
			toast.error(message);
		},
	});

	if (!data?.settlement) return null;

	const settlement = data.settlement;
	const mySign = isLandlord
		? settlement.landlordConfirmedAt
		: settlement.renterConfirmedAt;

	// Số trả lại 0 mà tổng trừ lớn hơn cọc → người thuê còn nợ lại.
	// Backend không trả số âm nên web phải tự nói rõ phần còn nợ.
	const totalDeducted =
		Number(settlement.unpaidUtilities) + Number(settlement.damageTotal);
	const outstanding = Math.max(
		0,
		totalDeducted - Number(settlement.depositHeld)
	);

	return (
		<section className='p-5 rounded-2xl border border-border bg-card'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<h2 className='font-bold flex items-center gap-2'>
					<Receipt className='w-4 h-4' />
					{M.settleTitle}
				</h2>
				<span
					className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
						data.completed
							? 'bg-emerald-500/10 text-emerald-600'
							: 'bg-amber-500/10 text-amber-600'
					}`}>
					{data.completed ? M.settleConfirmed : M.settleWaiting}
				</span>
			</div>

			<div className='space-y-1.5'>
				<AmountRow
					label={M.settleDeposit}
					value={settlement.depositHeld}
				/>
				<AmountRow
					label={M.settleUnpaid}
					value={settlement.unpaidUtilities}
				/>
				<AmountRow
					label={M.settleDamageTotal}
					value={settlement.damageTotal}
				/>
				<div className='pt-2 border-t border-border/50 space-y-1.5'>
					<AmountRow
						label={M.settleRefund}
						value={settlement.refundAmount}
						emphasis
					/>
					{/* Chỉ hiện khi thật sự còn nợ — nếu không thì gây hiểu nhầm */}
					{outstanding > 0 && (
						<AmountRow
							label={M.settleOutstanding}
							value={outstanding.toFixed(2)}
						/>
					)}
				</div>
			</div>

			{settlement.damages.length > 0 && (
				<div className='mt-3 pt-2 border-t border-border/50'>
					<p className='text-[11px] text-muted-foreground mb-1'>
						{M.settleDamages}
					</p>
					<ul className='space-y-1'>
						{settlement.damages.map((damage) => (
							<li
								key={damage.area}
								className='flex items-baseline justify-between gap-3 text-sm'>
								<span className='text-muted-foreground'>{damage.area}</span>
								<span className='font-semibold whitespace-nowrap'>
									{formatMoney(damage.amount)}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}

			<p className='text-[11px] text-muted-foreground mt-3'>{M.settleHint}</p>

			{!data.completed && !mySign && (
				<Button
					size='sm'
					className='mt-3'
					disabled={mutation.isPending}
					onClick={() => mutation.mutate(settlement.id)}>
					{mutation.isPending ? (
						<>
							<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
							…
						</>
					) : (
						<>
							<Check className='w-3.5 h-3.5 mr-2' />
							{M.settleConfirm}
						</>
					)}
				</Button>
			)}
		</section>
	);
}
