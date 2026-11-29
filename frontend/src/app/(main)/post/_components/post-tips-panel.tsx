// SCR:ROOM-04 — cột mẹo đăng tin bên phải form
'use client';
import { Separator } from '@/components/ui/separator';

interface PostTipsPanelProps {
	currentStep: number;
}

const TIPS_BY_STEP: Record<number, string[]> = {
	1: [
		'✓ Điền đầy đủ thông tin địa chỉ',
		'✓ Giá thuê phải chính xác',
		'✓ Diện tích phòng thực tế',
	],
	2: [
		'✓ Mô tả chi tiết, rõ ràng',
		'✓ Nêu rõ tiện ích xung quanh',
		'✓ Quy định nhà rõ ràng',
	],
	3: [
		'✓ Tối thiểu 3 ảnh chất lượng',
		'✓ Ảnh bìa nên là góc đẹp nhất',
		'✓ Chụp nhiều góc khác nhau',
	],
	4: ['✓ Kiểm tra kỹ thông tin', '✓ Đảm bảo số điện thoại chính xác'],
};

export function PostTipsPanel({ currentStep }: PostTipsPanelProps) {
	return (
		<div className='sticky top-24 bg-card border border-border rounded-xl p-6'>
			<h3 className='mb-4'>💡 Mẹo đăng tin hiệu quả</h3>
			<ul className='space-y-3 text-sm text-muted-foreground'>
				{(TIPS_BY_STEP[currentStep] ?? []).map((tip) => (
					<li key={tip}>{tip}</li>
				))}
			</ul>

			<Separator className='my-4' />

			<div className='text-sm'>
				<p className='mb-2 font-semibold'>Tin đăng mẫu:</p>
				<div className='bg-secondary rounded-lg p-3'>
					<p className='text-xs text-muted-foreground'>
						&quot;Phòng trọ 25m² gần ĐH Bách Khoa, đầy đủ nội thất, an ninh
						tốt. Giá 4.5tr/tháng.&quot;
					</p>
				</div>
			</div>
		</div>
	);
}
