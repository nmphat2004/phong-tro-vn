// SCR-MONEY-04 — hoá đơn điện nước của hợp đồng (FR-LEASE-003)
// REQ: ADR-019 (chỉ ghi nhận hai bên đối chiếu, không chuyển tiền),
//      BR-MONEY-002 (tiền là chuỗi, hiển thị qua formatMoney)
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Loader2, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import { formatDate } from '@/lib/time-format';
import {
	confirmInvoice,
	getInvoices,
	type UtilityInvoice,
} from '@/lib/api/lease.api';
import { LEASE_MESSAGES as M } from '@/lib/messages/lease';

interface InvoiceListProps {
	leaseId: string;
	/** Người đang xem có phải chủ phòng không (quyết định ai đã xác nhận). */
	isLandlord: boolean;
}

/** Một dòng "nhãn — số tiền". */
function AmountRow({ label, value }: { label: string; value: string }) {
	return (
		<div className='flex items-baseline justify-between gap-4'>
			<span className='text-sm text-muted-foreground'>{label}</span>
			<span className='text-sm font-semibold whitespace-nowrap'>
				{formatMoney(value)}
			</span>
		</div>
	);
}

/** Nhãn trạng thái đối chiếu của một hoá đơn, theo góc nhìn người đang xem. */
function statusText(invoice: UtilityInvoice, isLandlord: boolean): string {
	if (invoice.renterConfirmedAt && invoice.landlordConfirmedAt) {
		return M.invoiceConfirmedBoth;
	}
	const mineDone = isLandlord
		? invoice.landlordConfirmedAt
		: invoice.renterConfirmedAt;

	// Nói theo góc nhìn người đang xem, không nói "chờ người thuê" với chính
	// người thuê.
	return mineDone ? M.invoiceWaitingOther : M.invoiceYourTurn;
}

export function InvoiceList({ leaseId, isLandlord }: InvoiceListProps) {
	const queryClient = useQueryClient();

	const { data: invoices = [], isLoading } = useQuery({
		queryKey: ['lease-invoices', leaseId],
		queryFn: () => getInvoices(leaseId),
	});

	const mutation = useMutation({
		mutationFn: (invoiceId: string) => confirmInvoice(invoiceId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['lease-invoices', leaseId] });
			toast.success(M.confirmInvoiceSuccess);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.confirmInvoiceError;
			toast.error(message);
		},
	});

	if (isLoading) {
		return (
			<section className='p-5 rounded-2xl border border-border bg-card'>
				<SkeletonLine />
			</section>
		);
	}

	return (
		<section className='p-5 rounded-2xl border border-border bg-card'>
			<h2 className='font-bold mb-3 flex items-center gap-2'>
				<Receipt className='w-4 h-4' />
				{M.invoices}
			</h2>

			{invoices.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.noInvoices}</p>
			) : (
				<ul className='space-y-3'>
					{invoices.map((invoice) => {
						const mineDone = isLandlord
							? invoice.landlordConfirmedAt
							: invoice.renterConfirmedAt;
						const bothDone =
							invoice.renterConfirmedAt && invoice.landlordConfirmedAt;

						return (
							<li
								key={invoice.id}
								className='p-3 rounded-xl border border-border/60 space-y-1.5'>
								<div className='flex items-baseline justify-between gap-3'>
									<p className='text-sm font-bold'>
										Tháng {invoice.period.slice(0, 7)}
									</p>
									<span className='text-[11px] text-muted-foreground'>
										{statusText(invoice, isLandlord)}
									</span>
								</div>

								<AmountRow
									label={M.invoiceElectricity}
									value={invoice.electricityAmount}
								/>
								<AmountRow
									label={M.invoiceWater}
									value={invoice.waterAmount}
								/>
								<div className='flex items-baseline justify-between gap-3 pt-1.5 border-t border-border/50'>
									<span className='text-sm font-bold'>{M.invoiceTotal}</span>
									<span className='text-base font-extrabold text-primary whitespace-nowrap'>
										{formatMoney(invoice.totalAmount)}
									</span>
								</div>

								{invoice.period && (
									<p className='text-[11px] text-muted-foreground'>
										{formatDate(invoice.createdAt)}
									</p>
								)}

								{!mineDone && (
									<Button
										size='sm'
										variant={bothDone ? 'outline' : 'default'}
										onClick={() => mutation.mutate(invoice.id)}
										disabled={mutation.isPending}>
										{mutation.isPending ? (
											<>
												<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
												…
											</>
										) : (
											<>
												<Check className='w-3.5 h-3.5 mr-2' />
												{M.confirmInvoice}
											</>
										)}
									</Button>
								)}
							</li>
						);
					})}
				</ul>
			)}

			<p className='text-[11px] text-muted-foreground mt-3'>{M.invoiceHint}</p>
		</section>
	);
}

/** Khung xương trong lúc tải. */
function SkeletonLine() {
	return <div className='h-20 rounded-xl bg-secondary/40 animate-pulse' />;
}
