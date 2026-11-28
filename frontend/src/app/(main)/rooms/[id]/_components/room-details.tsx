// SCR:ROOM-03 — quy định, tiện nghi và mô tả của trang chi tiết phòng
import AmenityIcon from '@/components/room/amenity-icon';
import { PriceTag } from '@/components/room/price-tag';
import { Separator } from '@/components/ui/separator';
import { isPositiveMoney } from '@/lib/money-format';
import type { Room } from '@/types';

/** `minStay` rỗng hoặc giá trị giữ chỗ thì coi như chủ không đặt tối thiểu. */
function hasMinStay(minStay: string | undefined): boolean {
	return Boolean(minStay && minStay !== '0' && minStay !== '--');
}

interface RoomDetailsProps {
	room: Room;
}

/**
 * REQ: BR-ROOM-001 (cọc hiển thị qua `PriceTag`/`formatMoney`),
 * BR-MONEY-004 (nhãn "Thời gian ở tối thiểu" cạnh giá trị)
 */
export function RoomDetails({ room }: RoomDetailsProps) {
	const hasDeposit = isPositiveMoney(room.deposit);
	const showContract = hasDeposit || hasMinStay(room.minStay);

	return (
		<>
			{showContract ? (
				<>
					<div className='space-y-4'>
						<h2 className='text-xl font-bold'>Quy định &amp; Hợp đồng</h2>
						<div
							className={`grid grid-cols-1 ${hasDeposit && hasMinStay(room.minStay) ? 'md:grid-cols-2' : ''} gap-4`}>
							{hasDeposit ? (
								<div className='p-4 bg-secondary/10 rounded-xl border'>
									<p className='text-sm text-muted-foreground mb-1'>
										Tiền đặt cọc
									</p>
									<div className='font-bold text-primary'>
										<PriceTag amount={room.deposit} size='lg' />
									</div>
								</div>
							) : null}
							{hasMinStay(room.minStay) ? (
								<div className='p-4 bg-secondary/10 rounded-xl border'>
									<p className='text-sm text-muted-foreground mb-1'>
										Thời gian ở tối thiểu
									</p>
									<p className='text-lg font-bold'>{room.minStay}</p>
								</div>
							) : null}
						</div>
					</div>
					<Separator />
				</>
			) : null}

			{/* Amenities */}
			{room.amenities && room.amenities.length > 0 && (
				<div className='space-y-6'>
					<h2 className='text-xl font-bold'>Tiện nghi phòng</h2>
					<div className='grid grid-cols-2 md:grid-cols-4 gap-6 border border-border rounded-xl p-2'>
						{room.amenities.map(({ amenity }) => (
							<div
								key={amenity.id}
								className='flex flex-col items-center p-2 rounded-xl border border-transparent hover:border-primary/20 hover:bg-primary/5 transition-all text-center gap-3'>
								<AmenityIcon icon={amenity.icon} size='md' />
								<span className='text-sm font-medium'>{amenity.name}</span>
							</div>
						))}
					</div>
				</div>
			)}

			<Separator />

			{/* Description */}
			<div className='space-y-4'>
				<h2 className='text-xl font-bold'>Mô tả chi tiết</h2>
				<div className='prose prose-sm max-w-none text-foreground'>
					<p className='whitespace-pre-line leading-relaxed'>
						{room.description}
					</p>
				</div>
			</div>
		</>
	);
}
