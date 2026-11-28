import { formatMoneyInMillions } from '@/lib/money-format';

interface PriceTagProps {
	amount: string | number;
	period?: string;
	size?: 'sm' | 'md' | 'lg';
}

// REQ: BR-MONEY-002 (WEB-006: tiền đi qua chuỗi, không `Number()`)
export function PriceTag({
	amount,
	period = '/tháng',
	size = 'md',
}: PriceTagProps) {
	const textSizes = {
		sm: 'text-base',
		md: 'text-lg',
		lg: 'text-2xl',
	};

	const periodSizes = {
		sm: 'text-xs',
		md: 'text-sm',
		lg: 'text-base',
	};

	return (
		<div className='inline-flex items-baseline gap-1'>
			<span className={`${textSizes[size]} text-accent font-bold`}>
				{formatMoneyInMillions(amount)}tr
			</span>
			<span className={`${periodSizes[size]} text-muted-foreground`}>
				{period}
			</span>
		</div>
	);
}
