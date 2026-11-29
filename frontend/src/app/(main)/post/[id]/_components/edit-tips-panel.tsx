// SCR:ROOM-05 — cột mẹo bên phải form sửa tin
'use client';
import { Separator } from '@/components/ui/separator';

export function EditTipsPanel() {
	return (
		<div className='sticky top-24 bg-card border border-border rounded-xl p-6'>
			<h3 className='mb-4'>💡 Mẹo chỉnh sửa</h3>
			<ul className='space-y-3 text-sm text-muted-foreground'>
				<li>✓ Cập nhật giá thuê nếu có thay đổi</li>
				<li>✓ Thêm ảnh mới nếu bạn vừa sửa sang lại phòng</li>
				<li>✓ Mô tả rõ các tiện ích mới thêm vào</li>
				<li>✓ Kiểm tra kỹ địa chỉ và số điện thoại</li>
			</ul>

			<Separator className='my-4' />

			<div className='text-sm font-medium text-primary'>
				Việc cập nhật thông tin thường xuyên giúp tin đăng của bạn nổi bật
				hơn.
			</div>
		</div>
	);
}
