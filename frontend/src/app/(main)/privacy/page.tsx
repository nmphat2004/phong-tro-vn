// SCR-COMMON-06
// REQ: BR-DATA-011 (nói rõ dữ liệu gửi ra dịch vụ ngoài), BR-DATA-002 (chính
// sách riêng tư công khai), BR-DATA-009 (dữ liệu tổng hợp ẩn danh)
import Link from 'next/link';
import type { Metadata } from 'next';
import { PRIVACY_MESSAGES as M } from '@/lib/messages/privacy';

export const metadata: Metadata = {
	title: M.pageTitle,
	description: M.pageDescription,
};

/**
 * Chính sách dữ liệu và quyền riêng tư (`BR-DATA-011`, `BR-DATA-002`).
 *
 * **Vì sao cần trang này:** `BR-DATA-011` yêu cầu nói rõ **trước khi** gửi dữ
 * liệu ra dịch vụ ngoài. Thông báo tại chỗ bấm đã có (`DRAFT_DATA_NOTICE`), nhưng
 * chính sách thì **chưa tồn tại**: 8 link ở footer đều là `href='#'`, nên người
 * dùng muốn đọc trước khi dùng tính năng AI thì không có gì để đọc.
 *
 * **Nội dung phải khớp code, không phải khớp mong muốn:** mỗi mục dưới đây gắn
 * `BR-` đang có hiệu lực trong `docs/business-rules.md`. Không hứa gì chưa làm —
 * chính sách sai còn tệ hơn không có chính sách.
 */
export default function PrivacyPolicyPage() {
	return (
		<div className='mx-auto max-w-3xl px-4 py-10'>
			<h1 className='text-2xl font-bold'>{M.title}</h1>
			<p className='mt-2 text-sm text-muted-foreground'>{M.intro}</p>

			<div className='mt-8 space-y-8'>
				<section>
					<h2 className='font-semibold text-lg'>{M.aiTitle}</h2>
					<p className='mt-1 text-sm text-muted-foreground'>{M.aiBody}</p>
					<ul className='mt-2 list-disc pl-5 text-sm text-muted-foreground space-y-1'>
						{M.aiPoints.map((point) => (
							<li key={point}>{point}</li>
						))}
					</ul>
				</section>

				<section>
					<h2 className='font-semibold text-lg'>{M.whatWeStoreTitle}</h2>
					<ul className='mt-1 list-disc pl-5 text-sm text-muted-foreground space-y-1'>
						{M.whatWeStore.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
				</section>

				<section>
					<h2 className='font-semibold text-lg'>{M.retentionTitle}</h2>
					<ul className='mt-1 list-disc pl-5 text-sm text-muted-foreground space-y-1'>
						{M.retention.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
				</section>

				<section>
					<h2 className='font-semibold text-lg'>{M.aggregateTitle}</h2>
					<p className='mt-1 text-sm text-muted-foreground'>
						{M.aggregateBody}
					</p>
				</section>

				<section>
					<h2 className='font-semibold text-lg'>{M.rightsTitle}</h2>
					<ul className='mt-1 list-disc pl-5 text-sm text-muted-foreground space-y-1'>
						{M.rights.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
				</section>

				<section>
					<h2 className='font-semibold text-lg'>{M.contactTitle}</h2>
					<p className='mt-1 text-sm text-muted-foreground'>{M.contactBody}</p>
				</section>
			</div>

			<div className='mt-10 flex flex-wrap gap-3'>
				<Link
					href='/'
					className='inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary'>
					{M.backHome}
				</Link>
			</div>
		</div>
	);
}
