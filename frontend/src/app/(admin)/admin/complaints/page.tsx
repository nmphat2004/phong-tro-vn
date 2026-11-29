// SCR:ADMIN-06
// REQ: FR-TRUST-001 (hàng chờ khiếu nại + SLA 48 giờ),
// BR-TRUST-007 (quá hạn lên đầu, không tự đóng),
// BR-TRUST-008 (kết luận phải có lý do và căn cứ),
// BR-TRUST-009 (không xoá khiếu nại, chỉ đóng; mọi đổi trạng thái có nhật ký)
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Clock, Gavel, Loader2, Scale } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/time-format';
import {
	getAdminDisputes,
	resolveDispute,
	startDisputeReview,
	type Dispute,
	type DisputeCategory,
	type DisputeStatus,
} from '@/lib/api/dispute.api';
import { COMPLAINTS_MESSAGES as M } from '@/lib/messages/complaints';

const STATUS_LABELS: Record<DisputeStatus, string> = {
	OPEN: M.statusOpen,
	IN_REVIEW: M.statusInReview,
	RESOLVED: M.statusResolved,
	DISMISSED: M.statusDismissed,
};

const CATEGORY_LABELS: Record<DisputeCategory, string> = {
	DEPOSIT_NOT_RETURNED: M.categoryDeposit,
	ROOM_NOT_AS_DESCRIBED: M.categoryNotAsDescribed,
	LANDLORD_UNREACHABLE: M.categoryUnreachable,
	UNFAIR_DEDUCTION: M.categoryUnfairDeduction,
	SAFETY_OR_SECURITY: M.categorySafety,
	OTHER: M.categoryOther,
};

const FILTERS: { key: DisputeStatus | 'all'; label: string }[] = [
	{ key: 'all', label: M.filterAll },
	{ key: 'OPEN', label: M.filterOpen },
	{ key: 'IN_REVIEW', label: M.filterInReview },
	{ key: 'RESOLVED', label: M.filterResolved },
	{ key: 'DISMISSED', label: M.filterDismissed },
];

/** Số dòng mỗi trang — backend chặn trên 100. */
const ITEMS_PER_PAGE = 20;

/** Kết luận tối thiểu 20 ký tự — khớp ràng buộc backend (`BR-TRUST-008`). */
const MIN_RESOLUTION = 20;

/** Form đóng khiếu nại của một khiếu nại đang mở. */
function ResolveForm({
	dispute,
	onDone,
}: {
	dispute: Dispute;
	onDone: () => void;
}) {
	const queryClient = useQueryClient();
	const [outcome, setOutcome] = useState<'RESOLVED' | 'DISMISSED'>('RESOLVED');
	const [resolution, setResolution] = useState('');
	const [basisText, setBasisText] = useState('');

	const mutation = useMutation({
		mutationFn: () =>
			resolveDispute(dispute.id, {
				outcome,
				resolution: resolution.trim(),
				basis: basisText
					.split('\n')
					.map((line) => line.trim())
					.filter(Boolean),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['admin-disputes'] });
			toast.success(M.resolved);
			onDone();
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.resolveFailed;
			toast.error(message);
		},
	});

	const handleSubmit = () => {
		if (resolution.trim().length < MIN_RESOLUTION) {
			toast.error(M.needResolution);
			return;
		}
		if (basisText.trim() === '') {
			toast.error(M.needBasis);
			return;
		}
		mutation.mutate();
	};

	return (
		<div className='mt-3 pt-3 border-t border-border/50 space-y-2'>
			<p className='text-xs text-muted-foreground'>{M.resolveHint}</p>

			<div className='flex flex-wrap gap-2'>
				{(
					[
						['RESOLVED', M.outcomeResolved],
						['DISMISSED', M.outcomeDismissed],
					] as const
				).map(([value, label]) => (
					<Button
						key={value}
						type='button'
						size='sm'
						variant={outcome === value ? 'default' : 'outline'}
						onClick={() => setOutcome(value)}>
						{label}
					</Button>
				))}
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.resolution}</Label>
				<Textarea
					value={resolution}
					onChange={(event) => setResolution(event.target.value)}
					placeholder={M.resolutionPlaceholder}
					className='min-h-[80px]'
				/>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.basis}</Label>
				<Textarea
					value={basisText}
					onChange={(event) => setBasisText(event.target.value)}
					placeholder={M.basisPlaceholder}
					className='min-h-[60px]'
				/>
			</div>

			<Button size='sm' disabled={mutation.isPending} onClick={handleSubmit}>
				{mutation.isPending ? (
					<>
						<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
						{M.submitting}
					</>
				) : (
					<>
						<Gavel className='w-3.5 h-3.5 mr-2' />
						{M.submitResolve}
					</>
				)}
			</Button>
		</div>
	);
}

export default function AdminComplaintsPage() {
	const queryClient = useQueryClient();
	const [filter, setFilter] = useState<DisputeStatus | 'all'>('all');
	const [onlyOverdue, setOnlyOverdue] = useState(false);
	const [resolvingId, setResolvingId] = useState<string | null>(null);
	const [page, setPage] = useState(1);

	const { data, isLoading, isError } = useQuery({
		queryKey: ['admin-disputes', filter, onlyOverdue, page],
		queryFn: () =>
			getAdminDisputes({
				...(filter === 'all' ? {} : { status: filter }),
				onlyOverdue,
				page,
				limit: ITEMS_PER_PAGE,
			}),
	});

	const disputes = data?.data ?? [];
	const meta = data?.meta;

	const reviewMutation = useMutation({
		mutationFn: (id: string) => startDisputeReview(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['admin-disputes'] });
			toast.success(M.reviewStarted);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.reviewFailed;
			toast.error(message);
		},
	});

	return (
		<div className='p-6 space-y-4'>
			<div>
				<h1 className='text-2xl font-bold flex items-center gap-2'>
					<Scale className='w-6 h-6' />
					{M.title}
				</h1>
				<p className='text-sm text-muted-foreground mt-1'>{M.hint}</p>
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				{FILTERS.map((item) => (
					<Button
						key={item.key}
						size='sm'
						variant={filter === item.key ? 'default' : 'outline'}
						onClick={() => {
							setFilter(item.key);
							// Đổi bộ lọc thì số trang đổi theo — giữ trang cũ sẽ ra
							// trang trống hoặc nhảy cóc
							setPage(1);
						}}>
						{item.label}
					</Button>
				))}

				<label className='flex items-center gap-2 text-sm ml-2'>
					<Input
						type='checkbox'
						checked={onlyOverdue}
						onChange={(event) => {
							setOnlyOverdue(event.target.checked);
							setPage(1);
						}}
						className='w-4 h-4'
					/>
					{M.onlyOverdue}
				</label>
			</div>

			{isLoading ? (
				<div className='space-y-3'>
					<Skeleton className='h-24 w-full rounded-xl' />
					<Skeleton className='h-24 w-full rounded-xl' />
				</div>
			) : isError ? (
				<p className='text-sm text-destructive'>{M.loadingFailed}</p>
			) : disputes.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.empty}</p>
			) : (
				<ul className='space-y-3'>
					{disputes.map((dispute) => (
						<li
							key={dispute.id}
							className='rounded-xl border border-border bg-card p-4'>
							<div className='flex flex-wrap items-start justify-between gap-3'>
								<div className='min-w-0'>
									<div className='flex flex-wrap items-center gap-2'>
										<span className='font-semibold'>
											{CATEGORY_LABELS[dispute.category]}
										</span>
										<Badge variant='secondary' className='text-[10px]'>
											{STATUS_LABELS[dispute.status]}
										</Badge>
										{/* BR-TRUST-007 — cờ do backend tính, không tự so giờ */}
										{dispute.overdue && (
											<Badge
												variant='secondary'
												className='text-[10px] bg-rose-100 text-rose-700 hover:bg-rose-100 gap-1'>
												<AlertTriangle className='w-3 h-3' />
												{M.overdue}
												{dispute.overdueHours
													? ` ${dispute.overdueHours} ${M.hours}`
													: ''}
											</Badge>
										)}
									</div>

									<p className='text-sm mt-2 whitespace-pre-line'>
										{dispute.description}
									</p>

									<div className='flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground mt-2'>
										<span>
											{M.openedBy}: {dispute.openedBy?.fullName ?? '—'}
										</span>
										<span>
											{M.against}: {dispute.against?.fullName ?? '—'}
										</span>
										<span className='flex items-center gap-1'>
											<Clock className='w-3 h-3' />
											{M.dueAt}: {formatDateTime(dispute.dueAt)}
										</span>
										{dispute.room && (
											<Link
												href={`/admin/rooms`}
												className='text-primary hover:underline'>
												{M.room}: {dispute.room.title}
											</Link>
										)}
									</div>

									{dispute.evidenceUrls.length > 0 && (
										<div className='mt-2'>
											<p className='text-[11px] font-semibold'>
												{M.evidence}:
											</p>
											<ul className='flex flex-wrap gap-2 mt-1'>
												{dispute.evidenceUrls.map((url) => (
													<li key={url}>
														<a
															href={url}
															target='_blank'
															rel='noreferrer'
															className='text-[11px] text-primary hover:underline'>
															{url.split('/').pop()}
														</a>
													</li>
												))}
											</ul>
										</div>
									)}

									{/* BR-TRUST-009 — nhật ký, không có đường xoá */}
									{dispute.events && dispute.events.length > 0 && (
										<div className='mt-2'>
											<p className='text-[11px] font-semibold'>{M.events}:</p>
											<ul className='text-[11px] text-muted-foreground space-y-0.5'>
												{dispute.events.map((event) => (
													<li key={event.id}>
														{formatDateTime(event.createdAt)} —{' '}
														{event.fromStatus
															? `${STATUS_LABELS[event.fromStatus]} → `
															: ''}
														{STATUS_LABELS[event.toStatus]}
													</li>
												))}
											</ul>
										</div>
									)}

									{dispute.resolution && (
										<p className='text-xs mt-2'>
											<strong>{M.resolution}:</strong> {dispute.resolution}
										</p>
									)}
								</div>

								{dispute.status === 'OPEN' && (
									<Button
										size='sm'
										disabled={reviewMutation.isPending}
										onClick={() => reviewMutation.mutate(dispute.id)}>
										{reviewMutation.isPending ? (
											<>
												<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
												{M.reviewing}
											</>
										) : (
											M.startReview
										)}
									</Button>
								)}

								{dispute.status === 'IN_REVIEW' && (
									<Button
										size='sm'
										variant='outline'
										onClick={() =>
											setResolvingId(
												resolvingId === dispute.id ? null : dispute.id
											)
										}>
										{M.resolveTitle}
									</Button>
								)}
							</div>

							{resolvingId === dispute.id && (
								<ResolveForm
									dispute={dispute}
									onDone={() => setResolvingId(null)}
								/>
							)}
						</li>
					))}
				</ul>
			)}

			{/* Phân trang: bảng khiếu nại không tự xoá (`BR-TRUST-009`) nên chỉ
			    phình ra; không phân trang thì mỗi lần mở là tải cả bảng. */}
			{meta && meta.totalPages > 1 && (
				<div className='flex items-center justify-center gap-2 pt-2'>
					<Button
						variant='outline'
						size='sm'
						disabled={page <= 1}
						onClick={() => setPage((value) => Math.max(1, value - 1))}>
						Trước
					</Button>
					<span className='text-sm text-muted-foreground px-2'>
						Trang {meta.page} / {meta.totalPages} · {meta.total} khiếu nại
					</span>
					<Button
						variant='outline'
						size='sm'
						disabled={page >= meta.totalPages}
						onClick={() => setPage((value) => value + 1)}>
						Tiếp
					</Button>
				</div>
			)}
		</div>
	);
}
