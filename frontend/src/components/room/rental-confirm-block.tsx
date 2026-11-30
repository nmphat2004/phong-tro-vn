// SCR-DASH-01 — hàng chờ chủ phòng xác nhận "đã thuê" (ENG-020, BR-TRUST-001…003)
// REQ: BR-TRUST-002 (chỉ mức 2–3 được gắn huy hiệu "đã thuê"),
//      BR-TRUST-004 (máy không tự xác nhận — chủ phòng là người bấm)
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BadgeCheck, Loader2, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	confirmRental,
	getPendingRentalConfirmations,
} from '@/lib/api/review.api';
import { formatDate } from '@/lib/time-format';
import { RENTAL_CONFIRM_MESSAGES as M } from '@/lib/messages/rental-confirm';

/**
 * REQ: `ENG-020`, `SCR-DASH-01`, `BR-TRUST-002`.
 *
 * **Vì sao cần khối này:** endpoint `confirm-rental` đã có từ trước nhưng chủ
 * phòng **không có cách nào biết** đánh giá nào đang chờ mình. Hệ quả: mọi đánh
 * giá nằm ở mức `CONTACTED` (mới nhắn tin) vĩnh viễn, và huy hiệu "đã thuê" gần
 * như không bao giờ xuất hiện — đúng thứ `BR-TRUST-002` muốn có.
 *
 * `BR-TRUST-004`: **máy không tự xác nhận**. Đây là cam kết công khai mà người
 * thuê khác dựa vào, nên chỉ chủ phòng mới bấm được.
 */
export function RentalConfirmBlock() {
	const queryClient = useQueryClient();

	const { data: rows = [], isLoading } = useQuery({
		queryKey: ['rental-pending'],
		queryFn: getPendingRentalConfirmations,
		retry: false,
	});

	const mutation = useMutation({
		mutationFn: (row: { roomId: string; reviewId: string }) =>
			confirmRental(row.roomId, row.reviewId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['rental-pending'] });
			toast.success(M.confirmed);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.confirmFailed;
			toast.error(message);
		},
	});

	if (isLoading) {
		return (
			<div className='flex items-center gap-2 text-sm text-muted-foreground'>
				<Loader2 className='w-4 h-4 animate-spin' />…
			</div>
		);
	}

	// Không có gì chờ thì KHÔNG chiếm chỗ trên dashboard: chủ phòng mở trang để
	// làm việc, không phải để đọc một khối rỗng.
	if (rows.length === 0) return null;

	return (
		<section className='bg-card border border-amber-200 rounded-xl p-4 space-y-3'>
			<div>
				<h2 className='font-bold flex items-center gap-2'>
					<BadgeCheck className='w-4 h-4 text-amber-600' />
					{M.title}
				</h2>
				<p className='text-xs text-muted-foreground mt-1'>{M.hint}</p>
			</div>

			<ul className='space-y-2'>
				{rows.map((row) => (
					<li
						key={row.reviewId}
						className='p-3 rounded-lg border border-border/60 bg-background'>
						<div className='flex flex-wrap items-start justify-between gap-2'>
							<div className='min-w-0'>
								<p className='text-sm font-semibold'>
									{row.reviewer.fullName}
									<span className='text-muted-foreground font-normal'>
										{' '}
										· {row.roomTitle}
									</span>
								</p>
								<p className='flex items-center gap-0.5 mt-0.5 text-[11px] text-amber-600'>
									{Array.from({ length: row.rating }).map((_, index) => (
										<Star key={index} className='w-3 h-3 fill-amber-500' />
									))}
									<span className='ml-1 text-muted-foreground'>
										{row.rating} {M.starSuffix} · {formatDate(row.createdAt)}
									</span>
								</p>
								{row.comment && (
									<p className='text-xs text-muted-foreground mt-1 line-clamp-2'>
										{row.comment}
									</p>
								)}
							</div>

							<Button
								size='sm'
								disabled={mutation.isPending}
								onClick={() =>
									mutation.mutate({
										roomId: row.roomId,
										reviewId: row.reviewId,
									})
								}>
								{mutation.isPending ? (
									<Loader2 className='w-3.5 h-3.5 mr-1.5 animate-spin' />
								) : (
									<BadgeCheck className='w-3.5 h-3.5 mr-1.5' />
								)}
								{M.confirm}
							</Button>
						</div>
					</li>
				))}
			</ul>

			{/* Nói rõ hậu quả: đây là cam kết công khai, không phải nút trang trí */}
			<p className='text-[11px] text-amber-700'>{M.confirmNote}</p>
		</section>
	);
}
