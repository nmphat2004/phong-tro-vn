'use client';
import { useQuery } from '@tanstack/react-query';
import { Award, Info, Loader2 } from 'lucide-react';
import { getTrustHistory, getTrustScore } from '@/lib/api/trust.api';
import { formatDateTime } from '@/lib/time-format';
import { MY_TRUST_MESSAGES as M } from '@/lib/messages/my-trust';

/**
 * Tổng hợp uy tín của chính mình (`ENG-022`, `FR-TRUST-003`, `SCR-USER-02`).
 *
 * **Vì sao cần:** điểm uy tín hiện chỉ hiện trên trang tin của **chủ phòng**, cho
 * **người khác** xem. Chủ phòng không có chỗ nào xem điểm của mình, nên không biết
 * thành phần nào đang kéo điểm xuống — muốn cải thiện cũng không biết bắt đầu từ đâu.
 *
 * `BR-TRUST-006`: luôn hiện **số mẫu** và **ngày tính**; dưới ngưỡng mẫu thì không
 * hiện điểm, chỉ nói cần thêm gì — một con số từ 2 đánh giá là con số không đáng tin.
 */
export function TrustSummary() {
	const { data, isLoading } = useQuery({
		queryKey: ['my-trust'],
		queryFn: () => getTrustScore(),
	});

	const { data: history } = useQuery({
		queryKey: ['my-trust-history'],
		queryFn: () => getTrustHistory(),
	});

	if (isLoading) {
		return (
			<div className='flex items-center gap-2 text-sm text-muted-foreground'>
				<Loader2 className='w-4 h-4 animate-spin' />
				{M.loading}
			</div>
		);
	}

	if (!data) return null;

	return (
		<div className='space-y-4'>
			<div>
				<h2 className='font-bold flex items-center gap-2'>
					<Award className='w-4 h-4' />
					{M.title}
				</h2>
				<p className='text-xs text-muted-foreground mt-1'>{M.hint}</p>
			</div>

			{data.insufficientData ? (
				// BR-TRUST-006: không hiện điểm khi chưa đủ mẫu — nói rõ cần gì
				<div className='p-4 rounded-xl border border-border bg-secondary/40 text-sm'>
					<p className='font-semibold'>{M.notEnoughTitle}</p>
					<p className='text-muted-foreground mt-1'>
						{M.notEnoughBody.replace('{count}', String(data.sampleSize))}
					</p>
				</div>
			) : (
				<div className='flex items-baseline gap-2'>
					<span className='text-4xl font-bold text-primary'>{data.score}</span>
					<span className='text-sm text-muted-foreground'>/ 100</span>
				</div>
			)}

			{/* Thành phần: cho biết cái gì đang kéo điểm xuống */}
			{data.components && data.components.length > 0 && (
				<div>
					<p className='text-xs font-semibold mb-2'>{M.componentsTitle}</p>
					<ul className='space-y-1.5'>
						{data.components.map((component) => (
							<li key={component.key} className='text-xs'>
								<div className='flex items-center justify-between'>
									<span>{component.label}</span>
									{/*
									 * Hiện `contribution` trên thang **100** (điểm đóng góp vào tổng),
									 * KHÔNG so với `weight`: backend trả `weight` là trọng số gốc,
									 * còn `contribution` tính theo trọng số **đã chia lại** khi thiếu
									 * thành phần — hai thang khác nhau. So trực tiếp sẽ ra
									 * "7.1 / 5" và thanh tràn quá chiều rộng (đã gặp đúng lỗi này).
									 */}
									<span className='text-muted-foreground'>
										{component.contribution.toFixed(1)} điểm
									</span>
								</div>
								{/* Thanh theo thang 100 = phần đóng góp vào tổng điểm */}
								<div className='h-1.5 rounded-full bg-secondary mt-1 overflow-hidden'>
									<div
										className='h-full rounded-full bg-primary'
										style={{
											width: `${Math.min(100, Math.max(0, component.contribution))}%`,
										}}
									/>
								</div>
							</li>
						))}
					</ul>
				</div>
			)}

			<p className='text-[11px] text-muted-foreground flex items-start gap-1'>
				<Info className='w-3 h-3 mt-0.5 shrink-0' />
				{M.sampleNote
					.replace('{count}', String(data.sampleSize))
					.replace('{date}', formatDateTime(data.computedAt ?? ''))}
			</p>

			{/* Lịch sử: thấy được điểm lên/xuống thay vì chỉ con số hiện tại */}
			{history && history.length > 1 && (
				<div>
					<p className='text-xs font-semibold mb-2'>{M.historyTitle}</p>
					<ul className='space-y-1 text-xs text-muted-foreground'>
						{history.slice(0, 5).map((entry) => (
							<li key={entry.computedAt} className='flex justify-between'>
								<span>{formatDateTime(entry.computedAt)}</span>
								{/*
								 * `null` nghĩa là lúc đó **chưa đủ mẫu** (`BR-TRUST-006`). Hiện `—` thì
								 * người dùng không hiểu đó là "không có dữ liệu" hay "lỗi".
								 */}
								<span className='font-semibold text-foreground'>
									{entry.score === null ? M.historyNoScore : entry.score}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}
