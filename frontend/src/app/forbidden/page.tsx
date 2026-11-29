// SCR:COMMON-05
// REQ: WEB-004, ADR-011 (phân quyền theo năng lực — 403 là trạng thái thật,
// không phải lỗi hệ thống), BR-ADMIN-002 (không lộ thông tin nội bộ)
import Link from 'next/link';
import { COMMON_MESSAGES } from '@/lib/messages/common';

/**
 * Trang 403 — có tài khoản nhưng không đủ quyền (`SCR-COMMON-05`).
 *
 * **Vì sao cần:** trước đây người dùng vào khu không đủ quyền bị đẩy về trang chủ
 * hoặc thấy `null` — họ tưởng trang hỏng, hoặc tưởng mình gõ sai đường dẫn. Một
 * trang nói rõ "bạn không có quyền" khác hẳn với "không tìm thấy": cái đầu là
 * chuyện cấp quyền (liên hệ admin được), cái sau là chuyện đường dẫn.
 *
 * Không nói **thiếu quyền gì** và không nói **cần vai trò nào** — đó là thông tin
 * nội bộ, nói ra chỉ giúp người ta dò đường vào.
 */
export default function ForbiddenPage() {
	return (
		<div className='mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center'>
			<span className='text-4xl font-bold text-primary'>
				{COMMON_MESSAGES.forbiddenCode}
			</span>
			<h1 className='mt-2 text-2xl font-semibold text-foreground'>
				{COMMON_MESSAGES.forbiddenTitle}
			</h1>
			<p className='mt-2 text-sm text-muted-foreground'>
				{COMMON_MESSAGES.forbiddenDescription}
			</p>
			<div className='mt-6 flex flex-wrap items-center justify-center gap-3'>
				<Link
					href='/'
					className='inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90'>
					{COMMON_MESSAGES.forbiddenBackHome}
				</Link>
				<Link
					href='/login'
					className='inline-flex h-9 items-center justify-center rounded-md border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted'>
					{COMMON_MESSAGES.forbiddenLogin}
				</Link>
			</div>
		</div>
	);
}
