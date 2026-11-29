// SCR:ROOM-04 — bước 2 của form đăng tin: mô tả, tiện nghi, quy định nhà
'use client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import type { RoomFormData } from './room-form-schema';

interface StepDescriptionProps {
	register: UseFormRegister<RoomFormData>;
	errors: FieldErrors<RoomFormData>;
	setValue: UseFormSetValue<RoomFormData>;
	formData: RoomFormData;
	amenitiesList: { value: string; label: string }[];
}

/**
 * REQ: BR-FRAUD-001 (mô tả ngắn bị chấm điểm gian lận — gợi ý để trống dưới 50
 * ký tự), BR-ROOM-001 (tiện nghi là danh mục, không phải chuỗi tự do)
 */
export function StepDescription({
	register,
	errors,
	setValue,
	formData,
	amenitiesList,
}: StepDescriptionProps) {
	const toggleAmenity = (amenity: string) => {
		const current = formData.amenities || [];
		setValue(
			'amenities',
			current.includes(amenity)
				? current.filter((item) => item !== amenity)
				: [...current, amenity],
		);
	};

	return (
		<div className='space-y-6'>
			<h2 className='text-2xl font-bold'>Mô tả và Tiện nghi</h2>

			<div>
				<Label className='block mb-3 text-lg'>Mô tả chi tiết *</Label>
				<Textarea
					className='w-full px-4 py-3 rounded-lg border border-border bg-input-background min-h-[200px]'
					placeholder='Mô tả chi tiết về phòng của bạn...'
					{...register('description')}
				/>
				<div className='flex items-center justify-between mt-2'>
					<p className='text-sm text-muted-foreground'>
						{formData.description?.length || 0} ký tự
					</p>
					{errors.description && (
						<p className='text-sm text-red-500'>
							{errors.description.message}
						</p>
					)}
				</div>
			</div>

			<div>
				<Label className='block mb-2'>Tiện nghi</Label>
				<div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
					{amenitiesList.map((amenity) => (
						<Button
							type='button'
							variant='outline'
							size='lg'
							key={amenity.value}
							onClick={() => toggleAmenity(amenity.value)}
							className={`p-3 border rounded-lg transition-all ${
								formData.amenities?.includes(amenity.value)
									? 'border-primary bg-primary/10 text-primary font-semibold dark:border-primary hover:bg-primary/20 hover:text-primary'
									: 'border-border hover:bg-secondary'
							}`}>
							{amenity.value}
						</Button>
					))}
				</div>
			</div>

			<div>
				<Label className='block mb-2'>Quy định nhà</Label>
				<Textarea
					className='w-full px-4 py-3 rounded-lg border border-border bg-input-background min-h-[120px]'
					placeholder='Ví dụ: Không nuôi thú cưng, không hút thuốc trong phòng...'
					{...register('rules')}
				/>
			</div>
		</div>
	);
}
