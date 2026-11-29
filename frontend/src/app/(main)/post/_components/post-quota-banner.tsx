// SCR:ROOM-04 — hạn mức đăng tin theo mức xác minh (FR-ROOM-011, BR-ROOM-012)
'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Infinity as InfinityIcon } from 'lucide-react';
import { getRoomQuota } from '@/lib/api/room.api';
import { AUTH_MESSAGES as M } from '@/lib/messages/auth';

/**
 * REQ: `FR-ROOM-011`, `BR-ROOM-012`. Backend chặn bằng `409` khi vượt hạn mức,
 * nhưng web **không hiện hạn mức ở đâu cả**: chủ phòng điền cả form rồi mới bị
 * từ chối ở bước cuối, và không biết vì sao.
 *
 * Hiện **trước** khi họ bắt đầu điền. Đếm do backend làm — web không tự suy từ
 * danh sách tin (danh sách đó có thể đang tải hoặc lọc dở).
 */
export function PostQuotaBanner() {
	const { data } = useQuery({
		queryKey: ['room-quota'],
		queryFn: getRoomQuota,
		retry: false,
		staleTime: 60 * 1000,
	});

	if (!data) return null;

	const isFull = data.remaining <= 0;

	return (
		<div
			className={`mb-4 rounded-xl border px-4 py-3 ${
				isFull
					? 'border-rose-200 bg-rose-50'
					: 'border-border bg-card'
			}`}>
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<p className='text-sm flex items-center gap-2'>
					{isFull ? (
						<AlertTriangle className='w-4 h-4 text-rose-600 shrink-0' />
					) : (
						<InfinityIcon className='w-4 h-4 text-muted-foreground shrink-0' />
					)}
					<span className='font-medium'>{M.quotaLabel}:</span>
					<span className={isFull ? 'text-rose-700' : 'text-foreground'}>
						{data.used}/{data.limit} — {M.quotaRemaining} {data.remaining}
					</span>
				</p>

				{!data.isVerified && (
					<Link
						href='/profile'
						className='text-xs font-semibold text-primary hover:underline'>
						Xác minh để nâng hạn mức
					</Link>
				)}
			</div>

			{isFull && (
				<p className='text-xs text-rose-700 mt-1'>{M.quotaFull}</p>
			)}

			{!data.isVerified && !isFull && (
				<p className='text-[11px] text-muted-foreground mt-1'>
					{M.quotaUnverifiedHint}
				</p>
			)}
		</div>
	);
}
