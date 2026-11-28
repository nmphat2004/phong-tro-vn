// SCR:ROOM-04 — bước 1 của form đăng tin: thông tin cơ bản và vị trí
'use client';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { RoomFormData } from './room-form-schema';

interface StepBasicsProps {
	register: UseFormRegister<RoomFormData>;
	errors: FieldErrors<RoomFormData>;
	setValue: UseFormSetValue<RoomFormData>;
	formData: RoomFormData;
	roomTypes: { value: string; label: string; icon?: string }[];
	coords: { lat: number; lng: number } | null;
	onCoordsChange: (coords: { lat: number; lng: number }) => void;
	onGeocode: (url: string) => void;
	MapPreview: React.ComponentType<{
		lat: number;
		lng: number;
		onChange?: (lat: number, lng: number) => void;
	}>;
}

/**
 * REQ: BR-ROOM-001 (giá, điện, nước, cọc nhập số không âm),
 * BR-ROOM-002 (tiêu đề, loại phòng, địa chỉ bắt buộc)
 */
export function StepBasics({
	register,
	errors,
	setValue,
	formData,
	roomTypes,
	coords,
	onCoordsChange,
	onGeocode,
	MapPreview,
}: StepBasicsProps) {
	return (
		<div className='space-y-6'>
			<h2 className='text-2xl font-bold'>Thông tin cơ bản</h2>

			<div>
				<Label className='block mb-2'>Tiêu đề *</Label>
				<Input
					placeholder='Ví dụ: Phòng trọ 25m² gần ĐH Bách Khoa'
					{...register('title')}
					className={errors.title ? 'border-red-500' : ''}
				/>
				{errors.title && (
					<p className='text-sm text-red-500 mt-1'>{errors.title.message}</p>
				)}
			</div>

			<div>
				<Label className='block mb-3 text-lg'>Loại phòng *</Label>
				<div className='grid grid-cols-2 gap-3'>
					{roomTypes.map((type) => (
						<Button
							type='button'
							variant='outline'
							size='lg'
							key={type.value}
							onClick={() =>
								setValue('roomType', type.value, { shouldValidate: true })
							}
							className={`p-4 h-20 border rounded-lg text-left transition-all ${formData.roomType === type.value ? 'border-primary bg-primary/10 text-primary font-semibold dark:border-primary' : 'border-border hover:bg-secondary'}`}>
							<div className='text-2xl mb-2'>{type.icon}</div>
							<div>{type.label}</div>
						</Button>
					))}
				</div>
				{errors.roomType && (
					<p className='text-sm text-red-500 mt-1'>
						{errors.roomType.message}
					</p>
				)}
			</div>

			<div>
				<Label className='block mb-2'>Địa chỉ *</Label>
				<div className='flex gap-2 mb-3'>
					<Input
						placeholder='Nhập địa chỉ chi tiết (số nhà, đường, phường, quận)'
						{...register('address')}
						className={errors.address ? 'border-red-500 flex-1' : 'flex-1'}
					/>
				</div>

				{/* Dán link Google Maps để lấy toạ độ */}
				<div className='p-4 bg-primary/5 border border-primary/20 rounded-xl mb-4'>
					<Label className='text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-2 block'>
						Dán link Google Maps
					</Label>
					<div className='flex gap-2'>
						<Input
							id='gmaps-url'
							placeholder='Dán liên kết từ Google Maps vào đây (ví dụ: https://maps.app.goo.gl/...)'
							className='bg-card border-primary/30 focus:border-primary'
						/>
						<Button
							type='button'
							variant='default'
							className='bg-primary text-primary-foreground hover:bg-primary/90'
							onClick={() => {
								const input = document.getElementById(
									'gmaps-url'
								) as HTMLInputElement | null;
								if (input?.value) onGeocode(input.value);
							}}>
							Áp dụng
						</Button>
					</div>
					<p className='text-[10px] text-blue-500 dark:text-blue-400 mt-2 italic'>
						* Mở Google Maps, chọn vị trí nhà bạn, nhấn Chia sẻ {'->'} Sao chép
						liên kết rồi dán vào đây.
					</p>
				</div>

				{errors.address && (
					<p className='text-sm text-red-500 mt-1'>{errors.address.message}</p>
				)}
				{coords && (
					<div className='mt-4 animate-in fade-in slide-in-from-top-2 duration-300'>
						<Label className='text-xs text-muted-foreground mb-2 block font-medium uppercase'>
							Xem trước vị trí:
						</Label>
						<MapPreview
							lat={coords.lat}
							lng={coords.lng}
							onChange={(lat, lng) => onCoordsChange({ lat, lng })}
						/>
					</div>
				)}
			</div>

			<div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
				<div>
					<Label className='block mb-2'>Giá thuê (đ/tháng) *</Label>
					<Input
						type='number'
						placeholder='4500000'
						{...register('price')}
						className={errors.price ? 'border-red-500' : ''}
					/>
					{errors.price && (
						<p className='text-sm text-red-500 mt-1'>{errors.price.message}</p>
					)}
				</div>
				<div>
					<Label className='block mb-2'>Diện tích (m²) *</Label>
					<Input
						type='number'
						placeholder='25'
						{...register('area')}
						className={errors.area ? 'border-red-500' : ''}
					/>
					{errors.area && (
						<p className='text-sm text-red-500 mt-1'>{errors.area.message}</p>
					)}
				</div>
			</div>

			<div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
				<div>
					<Label className='block mb-2'>Tầng</Label>
					<Input type='number' placeholder='3' {...register('floor')} />
				</div>
				<div>
					<Label className='block mb-2'>Thời gian ở tối thiểu</Label>
					<Input placeholder='3 tháng' {...register('minStay')} />
				</div>
			</div>

			<div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
				<div>
					<Label className='block mb-2'>Tiền điện (đ/kWh)</Label>
					<Input
						type='number'
						placeholder='3500'
						{...register('electricityCost')}
					/>
				</div>
				<div>
					<Label className='block mb-2'>Tiền nước</Label>
					<Input type='number' placeholder='25000' {...register('waterCost')} />
					{/* REQ: BR-MONEY-004 — nói rõ con số là đơn giá hay phí tháng */}
					<select
						{...register('waterChargeType')}
						className='mt-2 w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
						<option value='PER_M3'>đồng / m³</option>
						<option value='PER_MONTH'>đồng / tháng</option>
					</select>
				</div>
				<div>
					<Label className='block mb-2'>Tiền cọc (đ)</Label>
					<Input type='number' placeholder='5000000' {...register('deposit')} />
				</div>
			</div>
		</div>
	);
}
