// SCR:ADMIN-07
// REQ: BR-ADMIN-007 (duyệt chung hàng với đánh giá), BR-REVIEW-013 (câu hỏi/đáp
// phải qua kiểm duyệt trước khi hiện công khai)
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, HelpCircle, Loader2, MessageSquare, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime } from '@/lib/time-format';
import {
	approveAllQa,
	getQaQueue,
	moderateQa,
	type QaQueueItem,
} from '@/lib/api/review.api';
import { QA_MODERATION_MESSAGES as M } from '@/lib/messages/qa-moderation';

const STATUSES: { key: 'PENDING' | 'APPROVED' | 'REJECTED'; label: string }[] = [
	{ key: 'PENDING', label: M.filterPending },
	{ key: 'APPROVED', label: M.filterApproved },
	{ key: 'REJECTED', label: M.filterRejected },
];

/**
 * REQ: `BR-ADMIN-007`, `BR-REVIEW-013`, `SCR-ADMIN-07`.
 *
 * **Lỗ hổng đã sửa:** câu hỏi/đáp lưu `PENDING`; `listQuestions` chỉ trả
 * `APPROVED`; API duyệt có — nhưng **không có màn nào để admin tìm ra câu đang
 * chờ**. Nên mọi câu nằm `PENDING` vĩnh viễn: người hỏi không bao giờ thấy câu
 * trả lời hiện lên, và người trả lời tưởng mình bị bỏ qua.
 *
 * Duyệt **chung hàng** với đánh giá (`BR-ADMIN-007`): cùng admin, cùng tiêu
 * chuẩn, nên hàng này gộp cả câu hỏi và câu trả lời trong một danh sách.
 */
export default function AdminQaModerationPage() {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>(
		'PENDING'
	);
	/** `ENG-037`: lọc theo quận — admin thường xử lý theo khu vực. */
	const [district, setDistrict] = useState('');
	/** `ENG-037`: lọc theo khoảng ngày — admin xử lý theo lô ("câu hỏi tuần trước"). */
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');

	const { data, isLoading, isError } = useQuery({
		queryKey: ['qa-queue', status, district, from, to],
		queryFn: () =>
			getQaQueue({
				status,
				...(district.trim() ? { district: district.trim() } : {}),
				...(from ? { from } : {}),
				...(to ? { to } : {}),
			}),
	});

	/**
	 * `ENG-037`: duyệt hàng loạt **trong phạm vi đang lọc**.
	 *
	 * Cố ý không có nút "duyệt tất cả toàn hệ thống": một cú bấm sai sẽ duyệt những
	 * câu hỏi cần đọc kỹ — và không lấy lại được. Nút này chỉ duyệt đúng những gì
	 * admin đang nhìn thấy trên màn hình.
	 */
	const approveAllMutation = useMutation({
		mutationFn: () =>
			approveAllQa({
				...(district.trim() ? { district: district.trim() } : {}),
				...(from ? { from } : {}),
				...(to ? { to } : {}),
			}),
		onSuccess: (result) => {
			queryClient.invalidateQueries({ queryKey: ['qa-queue'] });
			toast.success(
				M.approveAllSuccess
					.replace('{questions}', String(result.questions))
					.replace('{answers}', String(result.answers))
			);
		},
		onError: () => toast.error(M.actionFailed),
	});

	const mutation = useMutation({
		mutationFn: (input: {
			item: QaQueueItem;
			next: 'APPROVED' | 'REJECTED';
		}) => moderateQa(input.item.kind, input.item.id, input.next),
		onSuccess: (_result, input) => {
			queryClient.invalidateQueries({ queryKey: ['qa-queue'] });
			toast.success(
				input.next === 'APPROVED' ? M.approveSuccess : M.rejectSuccess
			);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.actionFailed;
			toast.error(message);
		},
	});

	const rows = data?.data ?? [];

	return (
		<div className='p-6 space-y-4'>
			<div>
				<h1 className='text-2xl font-bold flex items-center gap-2'>
					<MessageSquare className='w-6 h-6' />
					{M.title}
				</h1>
				<p className='text-sm text-muted-foreground mt-1'>{M.hint}</p>
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				{STATUSES.map((item) => (
					<Button
						key={item.key}
						size='sm'
						variant={status === item.key ? 'default' : 'outline'}
						onClick={() => setStatus(item.key)}>
						{item.label}
					</Button>
				))}

				{/* ENG-037: lọc theo quận — admin thường xử lý theo khu vực */}
				<Input
					value={district}
					onChange={(event) => setDistrict(event.target.value)}
					placeholder={M.districtPlaceholder}
					className='w-48 h-8 text-sm'
				/>

				{/* ENG-037: khoảng ngày — xử lý theo lô thay vì duyệt rải rác */}
				<Input
					type='date'
					value={from}
					onChange={(event) => setFrom(event.target.value)}
					aria-label={M.fromPlaceholder}
					className='w-40 h-8 text-sm'
				/>
				<span className='text-sm text-muted-foreground'>—</span>
				<Input
					type='date'
					value={to}
					onChange={(event) => setTo(event.target.value)}
					aria-label={M.toPlaceholder}
					className='w-40 h-8 text-sm'
				/>

				{status === 'PENDING' && rows.length > 0 && (
					<Button
						size='sm'
						variant='outline'
						disabled={approveAllMutation.isPending}
						onClick={() => {
							if (window.confirm(M.approveAllConfirm)) {
								approveAllMutation.mutate();
							}
						}}>
						{approveAllMutation.isPending && (
							<Loader2 className='w-4 h-4 mr-1 animate-spin' />
						)}
						{M.approveAll}
					</Button>
				)}
			</div>

			{isLoading ? (
				<div className='space-y-3'>
					<Skeleton className='h-24 w-full rounded-xl' />
					<Skeleton className='h-24 w-full rounded-xl' />
				</div>
			) : isError ? (
				<p className='text-sm text-destructive'>{M.loadingFailed}</p>
			) : rows.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.empty}</p>
			) : (
				<ul className='space-y-3'>
					{rows.map((item) => (
						<li
							key={`${item.kind}-${item.id}`}
							className='rounded-xl border border-border bg-card p-4'>
							<div className='flex flex-wrap items-center gap-2'>
								<Badge variant='secondary' className='text-[10px] gap-1'>
									{item.kind === 'QUESTION' ? (
										<HelpCircle className='w-3 h-3' />
									) : (
										<MessageSquare className='w-3 h-3' />
									)}
									{item.kind === 'QUESTION'
										? M.kindQuestion
										: M.kindAnswer}
								</Badge>
								<span className='text-[11px] text-muted-foreground'>
									{item.author.fullName} · {formatDateTime(item.createdAt)}
								</span>
							</div>

							<p className='text-sm mt-2 whitespace-pre-line'>{item.content}</p>

							{/* Ngữ cảnh để admin quyết mà không phải mở thêm trang */}
							<div className='mt-2 pt-2 border-t border-border/50 text-[11px] text-muted-foreground space-y-0.5'>
								{item.kind === 'ANSWER' && item.questionContent && (
									<p>
										<strong>{M.onQuestion}:</strong> {item.questionContent}
									</p>
								)}
								<p>
									<strong>{M.onReview}:</strong>{' '}
									{item.review.comment ?? M.noReviewComment}
									{item.review.roomTitle ? ` — ${item.review.roomTitle}` : ''}
								</p>
							</div>

							{status === 'PENDING' && (
								<div className='flex gap-2 mt-3'>
									<Button
										size='sm'
										disabled={mutation.isPending}
										onClick={() =>
											mutation.mutate({ item, next: 'APPROVED' })
										}>
										{mutation.isPending ? (
											<Loader2 className='w-3.5 h-3.5 mr-1.5 animate-spin' />
										) : (
											<Check className='w-3.5 h-3.5 mr-1.5' />
										)}
										{M.approve}
									</Button>
									<Button
										size='sm'
										variant='outline'
										disabled={mutation.isPending}
										onClick={() =>
											mutation.mutate({ item, next: 'REJECTED' })
										}>
										<X className='w-3.5 h-3.5 mr-1.5' />
										{M.reject}
									</Button>
								</div>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
