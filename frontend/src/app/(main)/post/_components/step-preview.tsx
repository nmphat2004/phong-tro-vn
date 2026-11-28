// SCR:ROOM-04 — bước 4 của form đăng tin: xem trước tin và gợi ý giá bằng AI
'use client';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatMoney } from '@/lib/money-format';
import type { RoomFormData } from './room-form-schema';

/** Một dòng "nhãn — giá trị" trong lưới thông số xem trước. */
function PreviewField({
	label,
	value,
}: {
	label: string;
	value: React.ReactNode;
}) {
	return (
		<div>
			<span className='text-xs sm:text-sm text-muted-foreground block mb-1'>
				{label}
			</span>
			<p className='text-lg'>{value}</p>
		</div>
	);
}

export interface PriceEstimate {
	currentPriceStatus: 'low' | 'fair' | 'high' | 'very_high';
	estimatedPrice: number;
	minPrice: number;
	maxPrice: number;
	suggestion?: string;
	similarRoomsCount?: number;
	matchedDistrict?: string;
	method?: string;
	aiInsight?: string;
}

interface StepPreviewProps {
	formData: RoomFormData;
	roomTypes: { value: string; label: string }[];
	amenitiesList: { value: string; label?: string }[];
	coords: { lat: number; lng: number } | null;
	onCoordsChange: (coords: { lat: number; lng: number }) => void;
	priceEstimate: PriceEstimate | null;
	isPriceLoading: boolean;
	onRefetchPrice: () => void;
	MapPreview: React.ComponentType<{
		lat: number;
		lng: number;
		onChange?: (lat: number, lng: number) => void;
	}>;
}

/** Lớp màu của khối gợi ý giá theo mức so với thị trường. */
const PRICE_STATUS_CLASS: Record<PriceEstimate['currentPriceStatus'], string> =
	{
		low: 'bg-primary/5 border-primary/20',
		fair: 'bg-green-500/10 border-green-500/30',
		high: 'bg-orange-500/10 border-orange-500/30',
		very_high: 'bg-red-500/10 border-red-500/30',
	};

/**
 * REQ: BR-PRICE-007 (gợi ý giá chỉ để tham khảo, không chặn đăng),
 * BR-MONEY-002 (mọi số tiền hiển thị qua `formatMoney`)
 */
export function StepPreview({
	formData,
	roomTypes,
	amenitiesList,
	coords,
	onCoordsChange,
	priceEstimate,
	isPriceLoading,
	onRefetchPrice,
	MapPreview,
}: StepPreviewProps) {
	const hasMinStay =
		Boolean(formData.minStay) &&
		formData.minStay !== '0' &&
		formData.minStay !== '--';

	return (
		<div className='space-y-6'>
			<h2 className='text-2xl font-bold'>Xem trước tin đăng</h2>

			<div className='bg-secondary rounded-xl p-4 sm:p-6 space-y-4'>
				<div>
					<h3 className='text-lg sm:text-xl font-semibold mb-2'>
						{formData.title}
					</h3>
					<p className='text-xs sm:text-sm text-muted-foreground'>
						{formData.address}
					</p>
				</div>

				<div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
					<PreviewField
						label='Loại phòng'
						value={roomTypes.find((t) => t.value === formData.roomType)?.label}
					/>
					<div>
						<span className='text-xs sm:text-sm text-muted-foreground block mb-1'>
							Giá thuê
						</span>
						<p className='text-lg sm:text-xl text-accent font-semibold'>
							{formatMoney(formData.price)}/tháng
						</p>
					</div>
					<PreviewField label='Diện tích' value={`${formData.area}m²`} />
					{formData.floor && formData.floor > 0 ? (
						<PreviewField label='Tầng' value={formData.floor} />
					) : null}
					{hasMinStay ? (
						<PreviewField
							label='Thời gian ở tối thiểu'
							value={formData.minStay}
						/>
					) : null}
					{formData.electricityCost && formData.electricityCost > 0 ? (
						<PreviewField
							label='Tiền điện'
							value={`${formatMoney(formData.electricityCost)}/kWh`}
						/>
					) : null}
					{formData.waterCost && formData.waterCost > 0 ? (
						<PreviewField
							label='Tiền nước'
							value={`${formatMoney(formData.waterCost)}/tháng`}
						/>
					) : null}
					{formData.deposit && formData.deposit > 0 ? (
						<PreviewField
							label='Tiền đặt cọc'
							value={formatMoney(formData.deposit)}
						/>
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

			{/* Gợi ý định giá AI */}
			{isPriceLoading && (
				<div className='rounded-xl p-5 text-sm border bg-secondary border-border animate-pulse'>
					<div className='flex items-center gap-2 mb-3'>
						<div className='h-5 w-5 bg-muted rounded-full'></div>
						<div className='h-5 bg-muted rounded w-1/3'></div>
					</div>
					<div className='h-4 bg-muted rounded w-3/4 mb-2'></div>
					<div className='h-3 bg-muted rounded w-1/2'></div>
				</div>
			)}
			{priceEstimate && !isPriceLoading && (
				<div
					className={`rounded-xl p-5 text-sm border animate-in fade-in slide-in-from-top-2 duration-300 ${PRICE_STATUS_CLASS[priceEstimate.currentPriceStatus]}`}>
					<p className='font-semibold mb-2 flex items-center gap-2 text-base'>
						<span>💡</span> Gợi ý định giá AI
					</p>
					<p className='text-muted-foreground'>
						Giá thị trường khu vực:{' '}
						<strong className='text-foreground'>
							{formatMoney(priceEstimate.estimatedPrice)}
						</strong>{' '}
						({formatMoney(priceEstimate.minPrice)} –{' '}
						{formatMoney(priceEstimate.maxPrice)})
					</p>
					<p className='mt-2 font-medium'>{priceEstimate.suggestion}</p>
					{Boolean(priceEstimate.similarRoomsCount) && (
						<p className='text-xs text-muted-foreground mt-1'>
							Dựa trên {priceEstimate.similarRoomsCount} phòng{' '}
							{priceEstimate.matchedDistrict
								? `cùng loại hình tại ${priceEstimate.matchedDistrict}`
								: 'cùng loại hình'}
						</p>
					)}
					{priceEstimate.aiInsight && (
						<div className='mt-2 pt-2 border-t border-border'>
							<p className='text-xs font-medium text-purple-600 dark:text-purple-400 flex items-center gap-1'>
								<span>🤖</span> AI nhận xét:
							</p>
							<p className='text-xs text-muted-foreground mt-0.5'>
								{priceEstimate.aiInsight}
							</p>
						</div>
					)}
					<button
						type='button'
						onClick={onRefetchPrice}
						className='mt-3 text-xs text-primary hover:text-primary/80 underline underline-offset-2 transition-colors'>
						🔄 Phân tích lại
					</button>
				</div>
			)}
		</div>
	);
}
