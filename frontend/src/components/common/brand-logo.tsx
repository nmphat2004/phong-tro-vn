// Biểu trưng dùng chung cho Phòng trọ VN (Mẫu C: mái chéo + điểm nhấn ấm).
import { cn } from '@/lib/utils';

interface BrandMarkProps {
	className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
	return (
		<svg
			viewBox='0 0 36 36'
			fill='none'
			xmlns='http://www.w3.org/2000/svg'
			aria-hidden='true'
			className={cn('w-8 h-8 shrink-0', className)}>
			<path
				d='M16.5 4.5 L5 14.2 V31.5 L11.5 26.2 V17.2 L16.5 13 Z'
				className='fill-primary'
			/>
			<path
				d='M19.5 4.5 L31 14.2 V31.5 L24.5 26.2 V17.2 L19.5 13 Z'
				className='fill-primary'
			/>
			<circle cx='18' cy='22.5' r='3.2' className='fill-warning' />
		</svg>
	);
}

interface BrandLogoProps {
	size?: 'sm' | 'md';
	className?: string;
}

export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
	return (
		<span className={cn('inline-flex items-center gap-2', className)}>
			<BrandMark className={size === 'sm' ? 'w-7 h-7' : 'w-8 h-8'} />
			<span
				className={cn(
					'font-bold tracking-tight text-foreground whitespace-nowrap',
					size === 'sm' ? 'text-lg' : 'text-xl',
				)}>
				Phòng trọ{' '}
				<span className='text-primary font-extrabold'>VN</span>
			</span>
		</span>
	);
}
