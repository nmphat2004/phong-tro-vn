// SCR:ROOM-03 — khối tiêu đề, thông số nhanh và giá của trang chi tiết phòng
// SCR:ROOM-08 — tổng chi phí tháng đầu (FR-MONEY-001)
import { Eye, MapPin, Star } from 'lucide-react';
import { moveInTotal } from '@phongtro/money';
import { PriceTag } from '@/components/room/price-tag';
import { formatMoney, isPositiveMoney } from '@/lib/money-format';
import { formatRelativeTime } from '@/lib/time-format';
import type { Room } from '@/types';

/** Loại phòng hiển thị khi phòng không khai `type` hoặc khai giá trị lạ. */
const ROOM_TYPE_LABELS: Record<string, string> = {
	room: 'Phòng trọ',
	house: 'Nhà riêng',
	shared: 'Ký túc xá',
	apartment: 'Chung cư',
	mini: 'Chung cư mini',
	service: 'Căn hộ dịch vụ',
};

function roomTypeLabel(type: string): string {
	return ROOM_TYPE_LABELS[type] ?? 'Phòng trọ';
}

interface RoomSummaryProps {
	room: Room;
}

/**
 * REQ: BR-ROOM-001 (giá, điện, nước, cọc hiển thị bằng `formatMoney`),
 * BR-MONEY-004 (nhãn đơn vị nằm ngay cạnh số)
 */
export function RoomSummary({ room }: RoomSummaryProps) {
	// Tiền nước chỉ cộng được khi chủ phòng khai là phí cố định tháng
	// (`PER_MONTH`); đơn giá đ/m³ phải biết sản lượng mới quy ra tiền.
	const waterAsMonthlyFee =
		room.waterChargeType === 'PER_MONTH' && isPositiveMoney(room.waterCost);

	return (
		<>
			{/* Title & Stats */}
			<div className='space-y-4'>
				<h1 className='text-2xl md:text-3xl font-bold tracking-tight'>
					{room.title}
				</h1>
				<div className='flex flex-wrap items-center gap-y-2 gap-4 text-sm text-muted-foreground'>
					<div className='flex items-center gap-1.5'>
						<MapPin className='w-4 h-4 text-primary shrink-0' />
						<span className='line-clamp-2 md:line-clamp-none'>
							{room.address}
						</span>
					</div>
					<a
						href='#room-map'
						className='text-primary font-medium hover:underline transition-all shrink-0'>
						Xem bản đồ
					</a>
					<div className='flex items-center gap-4 sm:ml-auto w-full sm:w-auto justify-between sm:justify-start pt-2 sm:pt-0 border-t border-border/30 sm:border-t-0'>
						<span className='flex items-center gap-1'>
							<Eye className='w-4 h-4' /> {room.viewCount} lượt xem
						</span>
						<span>{formatRelativeTime(room.createdAt)}</span>
					</div>
				</div>

				<div className='grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-secondary/20 rounded-2xl border border-border/50'>
					<div className='space-y-1'>
						<p className='text-[10px] text-muted-foreground uppercase font-bold tracking-wider'>
							Diện tích
						</p>
						<p className='font-extrabold text-lg text-foreground'>
							{room.area} m²
						</p>
					</div>
					{room.floor && room.floor > 0 ? (
						<div className='space-y-1'>
							<p className='text-[10px] text-muted-foreground uppercase font-bold tracking-wider'>
								Tầng
							</p>
							<p className='font-extrabold text-lg text-foreground'>
								{room.floor}
							</p>
						</div>
					) : (
						<div className='space-y-1'>
							<p className='text-[10px] text-muted-foreground uppercase font-bold tracking-wider'>
								Loại phòng
							</p>
							<p className='font-extrabold text-sm text-foreground truncate'>
								{roomTypeLabel(room.type)}
							</p>
						</div>
					)}
					<div className='space-y-1'>
						<p className='text-[10px] text-muted-foreground uppercase font-bold tracking-wider'>
							Đặt cọc
						</p>
						<p className='font-extrabold text-lg text-primary'>
							{isPositiveMoney(room.deposit)
								? formatMoney(room.deposit)
								: 'Không cọc'}
						</p>
					</div>
					<div className='space-y-1'>
						<p className='text-[10px] text-muted-foreground uppercase font-bold tracking-wider'>
							Đánh giá
						</p>
						<div className='flex items-center gap-1 mt-0.5'>
							<Star className='w-4 h-4 fill-amber-400 text-amber-400' />
							<span className='text-sm font-extrabold text-foreground'>
								{Number(room.avgRating).toFixed(1)}
							</span>
							<span className='text-xs text-muted-foreground'>
								({room.reviewCount})
							</span>
						</div>
					</div>
				</div>
			</div>

			{/* Price Component */}
			<div className='p-6 bg-primary/5 rounded-2xl border border-primary/10 text-left'>
				<div className='flex items-baseline gap-2'>
					<PriceTag amount={room.price} size='lg' />
				</div>
				{isPositiveMoney(room.electricityCost) ||
				isPositiveMoney(room.waterCost) ? (
					<div className='grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 py-4 border-t border-primary/10'>
						{isPositiveMoney(room.electricityCost) ? (
							<div className='flex items-center gap-2'>
								<div className='w-2 h-2 rounded-full bg-yellow-500' />
								<p className='text-sm text-foreground/80'>
									Điện:{' '}
									<span className='font-bold text-foreground'>
										{formatMoney(room.electricityCost)}/kWh
									</span>
								</p>
							</div>
						) : null}
						{isPositiveMoney(room.waterCost) ? (
							<div className='flex items-center gap-2'>
								<div className='w-2 h-2 rounded-full bg-blue-500' />
								<p className='text-sm text-foreground/80'>
									Nước:{' '}
									<span className='font-bold text-foreground'>
										{formatMoney(room.waterCost)}/tháng
									</span>
								</p>
							</div>
						) : null}
					</div>
				) : null}
			</div>

			{/* SCR-ROOM-08 — tiền phải trả khi nhận phòng.
			    REQ: FR-MONEY-001, BR-MONEY-004, BR-MONEY-005. Chỉ cộng **cùng đơn
			    vị**: tiền thuê (đ/tháng) + tiền cọc (đ). Tiền nước cộng được khi
			    chủ phòng khai là phí cố định tháng; nếu là đơn giá đ/m³ thì phải
			    biết sản lượng mới quy ra tiền (FR-LEASE-003). Tiền điện luôn là
			    đơn giá đ/kWh nên hiển thị riêng. */}
			<div className='p-5 rounded-2xl border border-border bg-card text-left'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3'>
					Khi nhận phòng (ước tính)
				</p>
				<div className='space-y-2'>
					<div className='flex items-baseline justify-between gap-4'>
						<span className='text-sm text-foreground/80'>Tiền thuê tháng đầu</span>
						<span className='text-sm font-semibold whitespace-nowrap'>
							{formatMoney(room.price)}
						</span>
					</div>
					<div className='flex items-baseline justify-between gap-4'>
						<span className='text-sm text-foreground/80'>
							Tiền cọc
							{!isPositiveMoney(room.deposit) && ' (không cọc)'}
						</span>
						<span className='text-sm font-semibold whitespace-nowrap'>
							{isPositiveMoney(room.deposit)
								? formatMoney(room.deposit)
								: '0 đ'}
						</span>
					</div>
					{waterAsMonthlyFee ? (
						<div className='flex items-baseline justify-between gap-4'>
							<span className='text-sm text-foreground/80'>Tiền nước</span>
							<span className='text-sm font-semibold whitespace-nowrap'>
								{formatMoney(room.waterCost)}
							</span>
						</div>
					) : null}
					<div className='flex items-baseline justify-between gap-4 pt-2 border-t border-border'>
						<span className='text-sm font-bold text-foreground'>Tổng cộng</span>
						<span className='text-xl font-extrabold text-primary whitespace-nowrap'>
							{formatMoney(
								moveInTotal({
									price: room.price,
									deposit: room.deposit,
									waterCost: room.waterCost,
									waterChargeType: room.waterChargeType,
								})
							)}
						</span>
					</div>
				</div>
				<p className='text-[11px] text-muted-foreground mt-3 leading-relaxed'>
					Chưa gồm tiền điện vì chủ phòng ghi <strong>đơn giá</strong>{' '}
					{formatMoney(room.electricityCost)}/kWh
					{isPositiveMoney(room.waterCost) && !waterAsMonthlyFee
						? ` và nước ${formatMoney(room.waterCost)}/m³`
						: ''}
					{' '}— số tiền thực trả tuỳ mức sử dụng.
				</p>
			</div>
		</>
	);
}
