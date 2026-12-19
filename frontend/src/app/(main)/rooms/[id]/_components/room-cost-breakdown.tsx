// SCR-ROOM-08 — tổng chi phí mỗi tháng, hiện theo KHOẢNG
// (FR-MONEY-001, BR-MONEY-007). Không tự tính: backend đã tính và trả khoảng.
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Wallet } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/money-format';
import { getCostBreakdown } from '@/lib/api/room.api';
import { ROOM_COST_MESSAGES as M } from '@/lib/messages/room-cost';
import { UtilityBenchmarkLine } from '@/components/room/utility-benchmark-line';

const MISSING_KIND_LABELS: Record<string, string> = {
	RENT: M.kindRent,
	ELECTRICITY: M.kindElectricity,
	WATER: M.kindWater,
	INTERNET: M.kindInternet,
	PARKING: M.kindParking,
	MANAGEMENT: M.kindManagement,
	GARBAGE: M.kindGarbage,
	OTHER: M.kindOther,
};

interface RoomCostBreakdownProps {
	roomId: string;
	/** Giá thuê từ tin, dùng khi chưa tải xong bảng chi phí. */
	fallbackRent: string;
	/** Quận lấy từ địa chỉ tin, cho dòng so sánh mặt bằng (`FR-MONEY-003`). */
	district?: string | null;
	/** Đơn giá điện/nước của tin để so với mặt bằng. */
	electricityPrice?: string | null;
	waterPrice?: string | null;
}

/**
 * REQ: `FR-MONEY-001` (tổng chi phí tháng), `BR-MONEY-007` (luôn là **khoảng**,
 * ghi rõ giả định), `BR-MONEY-008` (phí một lần tách riêng).
 *
 * Web **không** tự cộng tiền — backend đã cộng đúng đơn vị và đã biết khoản nào
 * phải nhân mức dùng. Trước đây khối này tự cộng thuê + cọc rồi ghi "tổng cộng",
 * khiến người thuê tưởng đó là toàn bộ tiền nhà mỗi tháng.
 */
export function RoomCostBreakdown({
	roomId,
	fallbackRent,
	district,
	electricityPrice,
	waterPrice,
}: RoomCostBreakdownProps) {
	const [occupants, setOccupants] = useState(1);

	const { data, isLoading } = useQuery({
		queryKey: ['cost-breakdown', roomId, occupants],
		queryFn: () => getCostBreakdown(roomId, occupants),
	});

	if (isLoading) {
		return (
			<div className='p-5 rounded-2xl border border-border bg-card'>
				<Skeleton className='h-6 w-40 mb-3' />
				<Skeleton className='h-16 w-full' />
			</div>
		);
	}

	// Chưa tải được bảng thì hiện giá thuê thôi, KHÔNG bịa tổng
	if (!data) {
		return (
			<div className='p-5 rounded-2xl border border-border bg-card text-left'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2'>
					{M.title}
				</p>
				<p className='text-lg font-bold'>{formatMoney(fallbackRent)}/tháng</p>
				<p className='text-[11px] text-muted-foreground mt-1'>
					{M.loadingFailed}
				</p>
			</div>
		);
	}

	const monthly = data.lines.filter((line) => !line.oneTime);
	const oneTime = data.lines.filter((line) => line.oneTime);

	return (
		<div className='p-5 rounded-2xl border border-border bg-card text-left'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
					<Wallet className='w-3.5 h-3.5' />
					{M.title}
				</p>
				{/* Số người đổi thì khoảng tiền đổi theo */}
				<div className='flex items-center gap-1.5'>
					<span className='text-[11px] text-muted-foreground'>
						{M.occupants}
					</span>
					<Button
						variant='outline'
						size='sm'
						className='h-7 w-7 p-0'
						onClick={() => setOccupants((n) => Math.max(1, n - 1))}
						disabled={occupants <= 1}>
						−
					</Button>
					<span className='text-sm font-bold w-4 text-center'>{occupants}</span>
					<Button
						variant='outline'
						size='sm'
						className='h-7 w-7 p-0'
						onClick={() => setOccupants((n) => Math.min(20, n + 1))}
						disabled={occupants >= 20}>
						+
					</Button>
				</div>
			</div>

			{/* Khoảng tổng — KHÔNG phải một con số (BR-MONEY-007) */}
			<div className='p-3 rounded-xl bg-secondary/40 mb-3'>
				<p className='text-[11px] text-muted-foreground mb-0.5'>{M.rangeLabel}</p>
				<p className='text-lg font-extrabold text-primary leading-tight'>
					{formatMoney(data.total.low)} – {formatMoney(data.total.high)}
				</p>
				<p className='text-[11px] text-muted-foreground mt-1'>
					{M.mediumLabel} {formatMoney(data.total.medium)}
				</p>
			</div>

			{/* Từng khoản, kèm đơn vị ngay cạnh số (BR-MONEY-004) */}
			<ul className='space-y-1.5'>
				{monthly.map((line) => (
					<li
						key={`${line.kind}-${line.unit}`}
						className='flex items-baseline justify-between gap-3 text-sm'>
						<span className='text-muted-foreground'>
							{line.label}
							<span className='text-[11px]'>
								{' '}
								{formatMoney(line.amount)}
								{line.unitLabel}
							</span>
						</span>
						<span className='font-semibold whitespace-nowrap'>
							{line.perLevel
								? line.perLevel.low === line.perLevel.high
									? formatMoney(line.perLevel.low)
									: `${formatMoney(line.perLevel.low)} – ${formatMoney(line.perLevel.high)}`
								: '—'}
						</span>
					</li>
				))}
			</ul>

			{/* Phí một lần: TÁCH RIÊNG, không nằm trong tổng tháng (BR-MONEY-008) */}
			{oneTime.length > 0 && (
				<div className='mt-3 pt-2 border-t border-border/50'>
					<p className='text-[11px] text-muted-foreground mb-1'>
						{M.oneTimeNote}
					</p>
					<ul className='space-y-1'>
						{oneTime.map((line) => (
							<li
								key={`${line.kind}-one-time`}
								className='flex items-baseline justify-between gap-3 text-sm'>
								<span className='text-muted-foreground'>{line.label}</span>
								<span className='font-semibold whitespace-nowrap'>
									{formatMoney(line.amount)}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}

			{/* Giả định — bắt buộc đi kèm con số (BR-MONEY-007) */}
			<p className='text-[11px] text-muted-foreground mt-3 leading-relaxed'>
				{data.explanation}
			</p>

			{/* Khoản tin chưa khai: nói rõ để người xem biết còn thiếu */}
			{data.missingKinds.length > 0 && (
				<p className='flex items-start gap-1.5 text-[11px] text-amber-600 mt-2'>
					<AlertCircle className='w-3.5 h-3.5 shrink-0 mt-0.5' />
					<span>
						{M.missingPrefix}{' '}
						{data.missingKinds
							.map((kind) => MISSING_KIND_LABELS[kind] ?? kind)
							.join(', ')}
						. {M.missingSuffix}
					</span>
				</p>
			)}

			{/* REQ: FR-MONEY-003 — so đơn giá điện/nước với mặt bằng quận.
			    Quận do BACKEND tách từ địa chỉ, web không tự phân tích. */}
			<UtilityBenchmarkLine
				district={data.district}
				electricity={electricityPrice}
				water={waterPrice}
			/>
		</div>
	);
}
