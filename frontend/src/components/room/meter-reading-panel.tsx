// SCR-DASH-01 — chủ phòng ghi chỉ số điện/nước theo tháng (FR-LEASE-003).
// Tiêu thụ và thành tiền do backend tính từ chỉ số, web chỉ hiển thị.
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/money-format';
import {
	createMeterReading,
	getMeterReadings,
	type MeterReadingInput,
} from '@/lib/api/room.api';
import { Gauge } from 'lucide-react';

/** Tháng hiện tại dạng `YYYY-MM` theo `Asia/Ho_Chi_Minh`. */
function currentPeriod(): string {
	const now = new Date(
		new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })
	);
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

const KIND_LABELS = {
	ELECTRICITY: 'Điện (kWh)',
	WATER: 'Nước (m³)',
} as const;

const KIND_UNITS = { ELECTRICITY: '/kWh', WATER: '/m³' } as const;

interface MeterReadingPanelProps {
	roomId: string;
	defaultElectricityPrice: string;
	defaultWaterPrice: string;
	onClose: () => void;
}

/**
 * REQ: FR-LEASE-003 (chủ phòng nhập chỉ số hằng tháng),
 * BR-LEASE-010 (chỉ số mới ≥ cũ — backend từ chối và trả thông điệp)
 */
export function MeterReadingPanel({
	roomId,
	defaultElectricityPrice,
	defaultWaterPrice,
	onClose,
}: MeterReadingPanelProps) {
	const [kind, setKind] = useState<keyof typeof KIND_LABELS>('ELECTRICITY');
	const [period, setPeriod] = useState(currentPeriod);
	const [previous, setPrevious] = useState('');
	const [current, setCurrent] = useState('');
	const [unitPrice, setUnitPrice] = useState(defaultElectricityPrice);
	const queryClient = useQueryClient();

	const { data: readings = [] } = useQuery({
		queryKey: ['meter-readings', roomId],
		queryFn: () => getMeterReadings(roomId),
	});

	const mutation = useMutation({
		mutationFn: (input: MeterReadingInput) => createMeterReading(roomId, input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['meter-readings', roomId] });
			toast.success('Đã lưu chỉ số');
			setPrevious('');
			setCurrent('');
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? 'Không lưu được chỉ số';
			toast.error(message);
		},
	});

	const handleKindChange = (next: keyof typeof KIND_LABELS) => {
		setKind(next);
		setUnitPrice(
			next === 'ELECTRICITY' ? defaultElectricityPrice : defaultWaterPrice
		);
	};

	const canSubmit =
		period !== '' &&
		previous !== '' &&
		current !== '' &&
		unitPrice !== '' &&
		!mutation.isPending;

	return (
		<div className='mt-3 p-4 rounded-xl border border-border bg-secondary/20 space-y-3'>
			<div className='flex items-center justify-between'>
				<p className='text-sm font-bold flex items-center gap-2'>
					<Gauge className='w-4 h-4' />
					Ghi chỉ số điện nước
				</p>
				<Button variant='ghost' size='sm' onClick={onClose}>
					Đóng
				</Button>
			</div>

			<div className='flex gap-2'>
				{(Object.keys(KIND_LABELS) as (keyof typeof KIND_LABELS)[]).map(
					(value) => (
						<Button
							key={value}
							type='button'
							variant={kind === value ? 'default' : 'outline'}
							size='sm'
							onClick={() => handleKindChange(value)}>
							{KIND_LABELS[value]}
						</Button>
					)
				)}
			</div>

			<div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
				<div>
					<Label className='block mb-1 text-xs'>Tháng</Label>
					<Input
						type='month'
						value={period}
						onChange={(event) => setPeriod(event.target.value)}
					/>
				</div>
				<div>
					<Label className='block mb-1 text-xs'>Chỉ số đầu kỳ</Label>
					<Input
						inputMode='decimal'
						placeholder='1234.00'
						value={previous}
						onChange={(event) => setPrevious(event.target.value)}
					/>
				</div>
				<div>
					<Label className='block mb-1 text-xs'>Chỉ số cuối kỳ</Label>
					<Input
						inputMode='decimal'
						placeholder='1289.00'
						value={current}
						onChange={(event) => setCurrent(event.target.value)}
					/>
				</div>
				<div>
					<Label className='block mb-1 text-xs'>
						Đơn giá (đ{KIND_UNITS[kind]})
					</Label>
					<Input
						inputMode='decimal'
						value={unitPrice}
						onChange={(event) => setUnitPrice(event.target.value)}
					/>
				</div>
			</div>

			<Button
				size='sm'
				disabled={!canSubmit}
				onClick={() =>
					mutation.mutate({ kind, period, previous, current, unitPrice })
				}>
				{mutation.isPending ? 'Đang lưu…' : 'Lưu chỉ số'}
			</Button>

			{readings.length > 0 && (
				<div className='max-h-52 overflow-y-auto pt-2 border-t border-border/50'>
					<ul className='space-y-1.5'>
						{readings.map((reading) => (
							<li
								key={reading.id}
								className='flex items-baseline justify-between gap-3 text-sm'>
								<span className='text-muted-foreground whitespace-nowrap'>
									{reading.period.slice(0, 7)} · {KIND_LABELS[reading.kind]}
								</span>
								<span className='font-semibold whitespace-nowrap'>
									{reading.consumption}
									{KIND_UNITS[reading.kind]} = {formatMoney(reading.charge)}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}
