// SCR-ROOM-05 — bước 4 của màn sửa tin: xem trước các thay đổi
'use client';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatMoney } from '@/lib/money-format';
import type { RoomFormData } from '../../_components/room-form-schema';

interface EditStepPreviewProps {
	formData: RoomFormData;
	roomTypes: { value: string; label: string }[];
	amenitiesList: { value: string }[];
	coords: { lat: number; lng: number } | null;
	onCoordsChange: (coords: { lat: number; lng: number }) => void;
	MapPreview: React.ComponentType<{
		lat: number;
		lng: number;
		onChange?: (lat: number, lng: number) => void;
	}>;
}

/** Một dòng "nhãn — giá trị" trong lưới xem trước. */
function Field({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<div>
			<span className='text-sm text-muted-foreground block mb-1'>{label}</span>
			<p className='text-lg'>{value}</p>
		</div>
	);
}

/**
 * REQ: BR-MONEY-002 (mọi số tiền qua `formatMoney`),
 * BR-MONEY-004 (nhãn đơn vị nằm cạnh số)
 */
export function EditStepPreview({
	formData,
	roomTypes,
	amenitiesList,
	coords,
	onCoordsChange,
	MapPreview,
}: EditStepPreviewProps) {
	const hasMinStay =
		Boolean(formData.minStay) &&
		formData.minStay !== '0' &&
		formData.minStay !== '--';

	return (
		<div className='space-y-6'>
			<h2 className='text-2xl font-bold'>Xem trước cập nhật</h2>

			<div className='bg-secondary rounded-xl p-6 space-y-4'>
				<div>
					<h3 className='text-xl font-semibold mb-2'>{formData.title}</h3>
					<p className='text-muted-foreground'>{formData.address}</p>
				</div>

				<div className='grid grid-cols-2 gap-4'>
					<Field
						label='Loại phòng'
						value={roomTypes.find((t) => t.value === formData.roomType)?.label}
					/>
					<div>
						<span className='text-sm text-muted-foreground block mb-1'>
							Giá thuê
						</span>
						<p className='text-xl text-accent font-semibold'>
							{formatMoney(formData.price)}/tháng
						</p>
					</div>
					<Field label='Diện tích' value={`${formData.area}m²`} />
					{formData.floor && formData.floor > 0 ? (
						<Field label='Tầng' value={formData.floor} />
					) : null}
					{hasMinStay ? (
						<Field label='Thời gian ở tối thiểu' value={formData.minStay} />
					) : null}
					{formData.electricityCost && formData.electricityCost > 0 ? (
						<Field
							label='Tiền điện'
							value={`${formatMoney(formData.electricityCost)}/kWh`}
						/>
					) : null}
					{formData.waterCost && formData.waterCost > 0 ? (
						<Field
							label='Tiền nước'
							value={`${formatMoney(formData.waterCost)}${
								formData.waterChargeType === 'PER_MONTH' ? '/tháng' : '/m³'
							}`}
						/>
					) : null}
					{formData.deposit && formData.deposit > 0 ? (
						<Field label='Tiền đặt cọc' value={formatMoney(formData.deposit)} />
					) : null}
				</div>

				<Separator />

				<div>
					<span className='text-sm text-muted-foreground block mb-2 font-semibold'>
						Mô tả
					</span>
					<p className='whitespace-pre-line text-sm'>{formData.description}</p>
				</div>

				{formData.amenities && formData.amenities.length > 0 && (
					<>
						<Separator />
						<div>
							<span className='text-sm text-muted-foreground block mb-2 font-semibold'>
								Tiện nghi
							</span>
							<div className='flex flex-wrap gap-2'>
								{formData.amenities.map((amenity) => (
									<Badge key={amenity} variant='default'>
										{amenitiesList.find((a) => a.value === amenity)?.value}
									</Badge>
								))}
							</div>
						</div>
					</>
				)}

				{formData.rules && (
					<>
						<Separator />
						<div>
							<span className='text-sm text-muted-foreground block mb-2 font-semibold'>
								Quy định nhà
							</span>
							<p className='whitespace-pre-line text-sm'>{formData.rules}</p>
						</div>
					</>
				)}

				{coords && (
					<>
						<Separator />
						<div>
							<span className='text-sm text-muted-foreground block mb-3 font-semibold'>
								Bản đồ vị trí
							</span>
							<MapPreview
								lat={coords.lat}
								lng={coords.lng}
								onChange={(lat, lng) => onCoordsChange({ lat, lng })}
							/>
						</div>
					</>
				)}
			</div>

			<div className='flex items-start gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg'>
				<div className='text-blue-600 dark:text-blue-400 mt-0.5'>ℹ️</div>
				<div className='flex-1 text-sm'>
					<p className='mb-1'>Các thay đổi sẽ được cập nhật ngay lập tức.</p>
					<p className='text-muted-foreground'>
						Đảm bảo thông tin chính xác để giữ uy tín cho tin đăng của bạn.
					</p>
				</div>
			</div>
		</div>
	);
}
