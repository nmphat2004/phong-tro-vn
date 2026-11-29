// SCR:MONEY-01
// REQ: FR-LEASE-001 (xem hợp đồng thuê, xác nhận ký, tải PDF),
//      ADR-019 (chỉ tải PDF và ký ngoài đời, không thanh toán trực tuyến),
//      BR-LEASE-004 (đủ hai bên xác nhận thì khoá, đổi thì làm phụ lục),
//      BR-LEASE-007 (câu miễn trừ tác vụ pháp lý)
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Download, FileText, Loader2, PenLine, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/money-format';
import { formatDate } from '@/lib/time-format';
import {
	downloadLeasePdf,
	getLease,
	signLease,
	type LeaseContract,
} from '@/lib/api/lease.api';
import { LEASE_MESSAGES as M } from '@/lib/messages/lease';
import { InvoiceList } from '@/components/room/invoice-list';
import { TicketList } from '@/components/room/ticket-list';
import { MoveInReportBlock } from '@/components/room/move-in-report-block';
import { MoveInCreateForm } from '@/components/room/move-in-create-form';
import { SettlementBlock } from '@/components/room/settlement-block';
import { SettlementCreateForm } from '@/components/room/settlement-create-form';
import { getMoveIn } from '@/lib/api/lease-lifecycle.api';
import { useAuthStore } from '@/stores/auth.store';

/** Nhãn + màu badge theo trạng thái hợp đồng. */
function statusBadge(status: LeaseContract['status']) {
	if (status === 'SIGNED') {
		return { label: M.statusSigned, className: 'bg-emerald-500/10 text-emerald-600' };
	}
	if (status === 'ENDED') {
		return { label: M.statusEnded, className: 'bg-muted text-muted-foreground' };
	}
	return { label: M.statusDraft, className: 'bg-amber-500/10 text-amber-600' };
}

/** Một dòng "nhãn — giá trị". */
function Row({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<div className='flex items-baseline justify-between gap-4 py-1.5'>
			<span className='text-sm text-muted-foreground'>{label}</span>
			<span className='text-sm font-semibold text-right'>{value}</span>
		</div>
	);
}

export default function LeaseDetailPage() {
	const params = useParams();
	// Tên tham số phải khớp tên thư mục route: `[contractId]` → `params.contractId`
	const contractId = params.contractId as string;
	const { user } = useAuthStore();
	const queryClient = useQueryClient();
	const [downloading, setDownloading] = useState(false);

	const { data: contract, isLoading, isError, error } = useQuery({
		queryKey: ['lease', contractId],
		queryFn: () => getLease(contractId),
		enabled: Boolean(contractId),
	});

	// `BR-LEASE-005`: chưa có biên bản nhận phòng đã hai bên xác nhận thì không
	// được lập tất toán. Dùng chung khoá cache với `MoveInReportBlock`.
	const { data: moveIn } = useQuery({
		queryKey: ['move-in', contractId],
		queryFn: () => getMoveIn(contractId),
		enabled: Boolean(contractId),
	});

	const signMutation = useMutation({
		mutationFn: () => signLease(contractId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['lease', contractId] });
			toast.success(M.signSuccess);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.signError;
			toast.error(message);
		},
	});

	const handleDownload = async () => {
		setDownloading(true);
		try {
			const blob = await downloadLeasePdf(contractId);
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `hop-dong-${contractId.slice(0, 8)}.pdf`;
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			toast.error(M.downloadError);
		} finally {
			setDownloading(false);
		}
	};

	if (isLoading) {
		return (
			<div className='container max-w-3xl py-10 space-y-4'>
				<Skeleton className='h-8 w-64' />
				<Skeleton className='h-40 w-full' />
				<Skeleton className='h-40 w-full' />
			</div>
		);
	}

	if (!contract) {
		const status = (error as { response?: { status?: number } })?.response
			?.status;
		return (
			<div className='container max-w-3xl py-16 text-center'>
				<FileText className='w-10 h-10 mx-auto text-muted-foreground mb-3' />
				<p className='text-muted-foreground'>{M.notFound}</p>
				{isError && (
					<p className='text-xs text-muted-foreground mt-2' data-testid='lease-error'>
						{status ? `HTTP ${status}` : String((error as Error)?.message ?? '')}
					</p>
				)}
			</div>
		);
	}

	const badge = statusBadge(contract.status);
	const isLandlord = contract.landlordId === user?.id;
	const isRenter = contract.renterId === user?.id;
	const mySignAt = isLandlord
		? contract.signedByLandlordAt
		: contract.signedByRenterAt;
	const otherSignAt = isLandlord
		? contract.signedByRenterAt
		: contract.signedByLandlordAt;
	const canSign = contract.status === 'DRAFT' && !mySignAt && (isLandlord || isRenter);

	return (
		<div className='container max-w-3xl py-8 space-y-5'>
			{/* Tiêu đề */}
			<div className='flex flex-wrap items-start justify-between gap-3'>
				<div>
					<h1 className='text-2xl font-bold'>{M.pageTitle}</h1>
					{contract.room && (
						<Link
							href={`/rooms/${contract.room.id}`}
							className='text-sm text-primary hover:underline'>
							{contract.room.title}
						</Link>
					)}
				</div>
				<Badge className={badge.className}>{badge.label}</Badge>
			</div>

			{/* Các bên */}
			<section className='p-5 rounded-2xl border border-border bg-card'>
				<h2 className='font-bold mb-2'>{M.parties}</h2>
				<Row label={M.landlord} value={contract.landlord?.fullName ?? '—'} />
				<Row label={M.renter} value={contract.renter?.fullName ?? '—'} />
			</section>

			{/* Phòng + thời hạn */}
			<section className='p-5 rounded-2xl border border-border bg-card'>
				<h2 className='font-bold mb-2'>{M.roomInfo}</h2>
				<Row label='Địa chỉ' value={contract.room?.address ?? '—'} />
				<Row
					label={M.term}
					value={`${formatDate(contract.startDate)} → ${formatDate(contract.endDate)}`}
				/>
				<Row
					label={M.months}
					value={`${contract.months} ${M.monthsUnit}`}
				/>
				<Row label={M.occupants} value={contract.occupants} />
			</section>

			{/* Tiền */}
			<section className='p-5 rounded-2xl border border-border bg-card'>
				<h2 className='font-bold mb-2'>{M.money}</h2>
				<Row
					label={M.monthlyRent}
					value={`${formatMoney(contract.monthlyRent)}/tháng`}
				/>
				<Row label={M.deposit} value={formatMoney(contract.deposit)} />
				<Row
					label={M.electricity}
					value={`${formatMoney(contract.electricityCost)}/kWh`}
				/>
				<Row
					label={M.water}
					value={`${formatMoney(contract.waterCost)}${
						contract.waterChargeType === 'PER_MONTH' ? '/tháng' : '/m³'
					}`}
				/>
			</section>

			{/* Điều khoản riêng */}
			{contract.terms && contract.terms.length > 0 && (
				<section className='p-5 rounded-2xl border border-border bg-card'>
					<h2 className='font-bold mb-2'>{M.terms}</h2>
					<ul className='space-y-1 text-sm list-disc pl-5'>
						{contract.terms.map((term) => (
							<li key={term}>{term}</li>
						))}
					</ul>
				</section>
			)}

			{/* Phụ lục */}
			<section className='p-5 rounded-2xl border border-border bg-card'>
				<h2 className='font-bold mb-2'>{M.amendments}</h2>
				{contract.amendments && contract.amendments.length > 0 ? (
					<ul className='space-y-2'>
						{contract.amendments.map((amendment) => (
							<li key={amendment.id} className='text-sm'>
								<span className='text-muted-foreground'>
									{formatDate(amendment.createdAt)} —{' '}
								</span>
								{amendment.reason}
							</li>
						))}
					</ul>
				) : (
					<p className='text-sm text-muted-foreground'>{M.noAmendments}</p>
				)}
			</section>

			{/* Hoá đơn điện nước */}
			<InvoiceList leaseId={contract.id} isLandlord={isLandlord} />

			{/* REQ: FR-LEASE-004 — phiếu sửa chữa */}
			<TicketList leaseId={contract.id} isLandlord={isLandlord} />

			{/* REQ: FR-LEASE-002 — biên bản nhận phòng (chứng từ khi tất toán) */}
			<MoveInReportBlock leaseId={contract.id} isLandlord={isLandlord} />
			{/* REQ: FR-LEASE-002 — form LẬP biên bản, chỉ chủ phòng */}
			<MoveInCreateForm leaseId={contract.id} isLandlord={isLandlord} />

			{/* REQ: FR-LEASE-005 — bản tất toán trả phòng */}
			<SettlementBlock leaseId={contract.id} isLandlord={isLandlord} />
			{/* REQ: FR-LEASE-005, BR-LEASE-005 — form LẬP tất toán; chặn khi chưa
			    có biên bản nhận phòng đã hai bên xác nhận */}
			<SettlementCreateForm
				leaseId={contract.id}
				isLandlord={isLandlord}
				moveInComplete={Boolean(moveIn?.complete)}
			/>

			{/* Ký */}
			<section className='p-5 rounded-2xl border border-border bg-card space-y-3'>
				<p className='text-xs text-muted-foreground'>{M.signedHint}</p>

				<div className='flex flex-wrap gap-2 text-sm'>
					<span className={mySignAt ? 'text-emerald-600' : 'text-muted-foreground'}>
						{mySignAt ? `✓ ${M.signedByMe}` : M.waitingOther}
					</span>
					{!otherSignAt && (
						<span className='text-muted-foreground'>· {M.waitingOther}</span>
					)}
				</div>

				<div className='flex flex-wrap gap-2'>
					{canSign && (
						<Button
							onClick={() => signMutation.mutate()}
							disabled={signMutation.isPending}>
							{signMutation.isPending ? (
								<>
									<Loader2 className='w-4 h-4 mr-2 animate-spin' />
									{M.signing}
								</>
							) : (
								<>
									<PenLine className='w-4 h-4 mr-2' />
									{M.sign}
								</>
							)}
						</Button>
					)}
					<Button
						variant='outline'
						onClick={handleDownload}
						disabled={downloading}>
						{downloading ? (
							<>
								<Loader2 className='w-4 h-4 mr-2 animate-spin' />
								{M.downloading}
							</>
						) : (
							<>
								<Download className='w-4 h-4 mr-2' />
								{M.download}
							</>
						)}
					</Button>
				</div>

				<Separator />
				<p className='flex items-start gap-2 text-xs text-muted-foreground'>
					<ShieldAlert className='w-4 h-4 shrink-0 mt-0.5' />
					<span>
						{M.escrow} {M.legal}
					</span>
				</p>
			</section>
		</div>
	);
}
