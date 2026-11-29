// SCR:ROOM-04 — thanh tiến trình 4 bước của form đăng tin
'use client';
import { Check } from 'lucide-react';

export interface PostStep {
	number: number;
	title: string;
}

interface StepIndicatorProps {
	steps: PostStep[];
	currentStep: number;
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
	return (
		<div className='mb-8'>
			<div className='flex items-center justify-between mb-4'>
				{steps.map((step, index) => (
					<div
						key={step.number}
						className='flex items-center flex-1 last:flex-none'>
						<div className='flex flex-col items-center shrink-0'>
							<div
								className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm ${
									currentStep >= step.number
										? 'bg-primary text-white font-bold'
										: 'bg-secondary text-muted-foreground'
								}`}>
								{currentStep > step.number ? (
									<Check className='w-5 h-5' />
								) : (
									step.number
								)}
							</div>
							<span className='text-xs sm:text-sm mt-2 hidden sm:block text-center font-medium max-w-[120px]'>
								{step.title}
							</span>
						</div>
						{index < steps.length - 1 && (
							<div
								className={`flex-1 h-0.5 sm:h-1 mx-2 sm:mx-4 ${
									currentStep > step.number ? 'bg-primary' : 'bg-secondary'
								}`}
							/>
						)}
					</div>
				))}
			</div>
		</div>
	);
}
