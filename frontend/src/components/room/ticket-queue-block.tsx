// SCR-DASH-02 — hàng chờ phiếu sửa chữa của chủ phòng (FR-LEASE-004)
// REQ: BR-LEASE-012 (khẩn mới có hạn 24 giờ, cờ quá hạn do backend tính)
'use client';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Wrench } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getMyTickets } from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

/** Trạng thái còn cần chủ phòng làm gì đó — bỏ phiếu đã xong. */
const NEEDS_ATTENTION = new Set(['OPEN', 'ACKED', 'IN_PROGRESS', 'DISPUTED']);

/**
 * REQ: `FR-LEASE-004`, `SCR-DASH-02`. Người thuê mở phiếu ở trang hợp đồng, nhưng
 * chủ phòng không mở từng hợp đồng để xem có việc gì — phiếu khẩn 24 giờ trôi
 * qua hạn mà không ai biết. Khối này gom việc về một chỗ.
 *
 * Web **không** tự tính quá hạn: `overdue` và `overdueHours` do backend trả
 * (`BR-LEASE-012`), vì hạn tính theo giờ UTC của server.
 */
export function TicketQueueBlock() {
	const { data: tickets = [], isLoading } = useQuery({
		queryKey: ['my-tickets'],
		queryFn: getMyTickets,
		retry: false,
	});

	const pending = tickets.filter((ticket) =>
		NEEDS_ATTENTION.has(ticket.status)
	);

	if (isLoading) {
		return (
			<div className='bg-card border border-border rounded-xl p-6'>
				<Skeleton className='h-5 w-48 mb-3' />
				<Skeleton className='h-10 w-full' />
			</div>
		);
	}

	return (
		<div className='bg-card border border-border rounded-xl p-6'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<h2 className='flex items-center gap-2 font-bold'>
					<Wrench className='w-4 h-4' />
					{M.queueTitle}
				</h2>
				<span className='text-xs text-muted-foreground'>
					{pending.length} {M.queueCount}
				</span>
			</div>

			{pending.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.queueEmpty}</p>
			) : (
				<ul className='space-y-2'>
					{pending.map((ticket) => (
						<li
							key={ticket.id}
							className='flex items-start justify-between gap-3 rounded-xl border border-border/60 p-3'>
							<div className='min-w-0'>
								<p className='text-sm font-medium truncate'>{ticket.title}</p>
								<p className='text-[11px] text-muted-foreground line-clamp-2'>
									{ticket.description}
								</p>
								{ticket.overdue && (
									<Badge
										variant='secondary'
										className='mt-1 text-[10px] bg-rose-100 text-rose-700 hover:bg-rose-100 gap-1'>
										<AlertTriangle className='w-3 h-3' />
										{M.queueOverdue}
										{ticket.overdueHours
											? ` ${ticket.overdueHours} ${M.ticketOverdueHours}`
											: ''}
									</Badge>
								)}
							</div>
							{/* Chuyển sang trang hợp đồng — nơi có nút đổi trạng thái
							    theo vai và lịch sử phiếu (BR-LEASE-011) */}
							<Link
								href={`/lease/${ticket.leaseId}`}
								className='shrink-0 text-xs font-semibold text-primary flex items-center gap-1'>
								{M.queueView}
								<ArrowRight className='w-3 h-3' />
							</Link>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
