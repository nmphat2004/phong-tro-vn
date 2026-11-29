// SCR-ROOM-08 — form khai chi phí của tin, chỉ chủ phòng (FR-MONEY-001)
// REQ: BR-MONEY-004 (mỗi khoản phải có đơn vị), BR-MONEY-008 (phí một lần tách
// riêng và chỉ dùng cho khoản OTHER), BR-MONEY-002 (tiền là chuỗi thập phân)
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getCostBreakdown, replaceCostItems } from '@/lib/api/room.api';
import { ROOM_COST_MESSAGES as M } from '@/lib/messages/room-cost';

/** Giá trị enum `CostKind` của backend. */
type CostKind =
	| 'RENT'
	| 'ELECTRICITY'
	| 'WATER'
	| 'INTERNET'
	| 'PARKING'
	| 'MANAGEMENT'
	| 'GARBAGE'
	| 'OTHER';

/** Giá trị enum `CostUnit`. `ONE_TIME` chỉ hợp với `OTHER` (`BR-MONEY-008`). */
type CostUnit = 'PER_MONTH' | 'PER_KWH' | 'PER_M3' | 'PER_PERSON' | 'ONE_TIME';

const KIND_LABELS: Record<CostKind, string> = {
	RENT: M.kindRent,
	ELECTRICITY: M.kindElectricity,
	WATER: M.kindWater,
	INTERNET: M.kindInternet,
	PARKING: M.kindParking,
	MANAGEMENT: M.kindManagement,
	GARBAGE: M.kindGarbage,
	OTHER: M.kindOther,
};

const UNIT_LABELS: Record<CostUnit, string> = {
	PER_MONTH: M.unitPerMonth,
	PER_KWH: M.unitPerKwh,
	PER_M3: M.unitPerM3,
	PER_PERSON: M.unitPerPerson,
	ONE_TIME: M.unitOneTime,
};

/** Chuỗi thập phân tối đa 2 chữ số — khớp `MONEY_DECIMAL_PATTERN` của backend. */
const MONEY_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

interface DraftCost {
	kind: CostKind;
	amount: string;
	unit: CostUnit;
}

const EMPTY_COST: DraftCost = { kind: 'INTERNET', amount: '', unit: 'PER_MONTH' };

interface RoomCostFormProps {
	roomId: string;
	/** Chỉ chủ phòng khai được (`PUT /rooms/:id/costs` cần `LandlordGuard`). */
	isOwner: boolean;
}

/**
 * REQ: `FR-MONEY-001`. Trước đây chỉ có khối **xem** nên chủ phòng không khai
 * được internet/gửi xe/phí quản lý — người thuê vào ở mới bị "sốc" vì tổng thật
 * cao hơn giá thuê.
 *
 * `BR-MONEY-004`: đơn vị là trường bắt buộc, không mặc định ngầm — thiếu đơn vị
 * thì không cộng được đồng/tháng với đồng/kWh.
 */
export function RoomCostForm({ roomId, isOwner }: RoomCostFormProps) {
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [items, setItems] = useState<DraftCost[]>([]);
	const [loaded, setLoaded] = useState(false);

	// Đọc bảng hiện có để điền sẵn khi chủ phòng bấm mở form
	const { data } = useQuery({
		queryKey: ['cost-breakdown', roomId, 1],
		queryFn: () => getCostBreakdown(roomId, 1),
		enabled: isOwner,
	});

	const mutation = useMutation({
		mutationFn: () =>
			replaceCostItems(
				roomId,
				items.map((item) => ({
					kind: item.kind,
					amount: item.amount.trim(),
					unit: item.unit,
				}))
			),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['cost-breakdown', roomId] });
			toast.success(M.editSaved);
			setOpen(false);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.editError;
			toast.error(message);
		},
	});

	if (!isOwner) return null;

	const openForm = () => {
		if (!loaded && data) {
			setItems(
				data.lines
					.filter((line) => line.kind !== 'RENT')
					.map((line) => ({
						kind: line.kind as CostKind,
						amount: line.amount,
						unit: line.unit as CostUnit,
					}))
			);
			setLoaded(true);
		}
		setOpen((value) => !value);
	};

	const update = (index: number, patch: Partial<DraftCost>) => {
		setItems((prev) =>
			prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
		);
	};

	const handleSubmit = () => {
		if (items.length === 0) {
			toast.error(M.editNeedKind);
			return;
		}
		for (const item of items) {
			if (!MONEY_PATTERN.test(item.amount.trim())) {
				toast.error(M.editAmountFormat);
				return;
			}
		}
		mutation.mutate();
	};

	return (
		<section className='p-5 rounded-2xl border border-border bg-card space-y-3 text-left'>
			<div className='flex items-center justify-between gap-3'>
				<div>
					<h2 className='font-bold'>{M.editTitle}</h2>
					<p className='text-xs text-muted-foreground mt-1'>{M.editHint}</p>
				</div>
				<Button size='sm' variant='outline' onClick={openForm}>
					{open ? M.editClose : M.editOpen}
				</Button>
			</div>

			{open && (
				<>
					<ul className='space-y-3'>
						{items.map((item, index) => (
							<li
								// Dòng nhập không có id ổn định; thứ tự là danh tính
								key={index}
								className='rounded-xl border border-border/60 p-3 space-y-2'>
								<div className='flex flex-wrap gap-2'>
									<select
										value={item.kind}
										onChange={(event) =>
											update(index, { kind: event.target.value as CostKind })
										}
										className='h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
										{(Object.keys(KIND_LABELS) as CostKind[])
											.filter((kind) => kind !== 'RENT')
											.map((kind) => (
												<option key={kind} value={kind}>
													{KIND_LABELS[kind]}
												</option>
											))}
									</select>

									<Input
										value={item.amount}
										onChange={(event) =>
											update(index, { amount: event.target.value })
										}
										placeholder={M.editAmount}
										inputMode='decimal'
										className='w-28'
									/>

									<select
										value={item.unit}
										onChange={(event) =>
											update(index, { unit: event.target.value as CostUnit })
										}
										className='h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
										{(Object.keys(UNIT_LABELS) as CostUnit[])
											// `BR-MONEY-008`: phí một lần chỉ dùng cho khoản OTHER
											.filter(
												(unit) => unit !== 'ONE_TIME' || item.kind === 'OTHER'
											)
											.map((unit) => (
												<option key={unit} value={unit}>
													{UNIT_LABELS[unit]}
												</option>
											))}
									</select>

									<Button
										type='button'
										variant='ghost'
										size='sm'
										onClick={() =>
											setItems((prev) => prev.filter((_, i) => i !== index))
										}>
										<Trash2 className='w-4 h-4 text-destructive' />
									</Button>
								</div>
							</li>
						))}
					</ul>

					<p className='text-[11px] text-muted-foreground'>
						{M.unitOneTimeNote}
					</p>

					<div className='flex gap-2'>
						<Button
							type='button'
							variant='outline'
							size='sm'
							onClick={() => setItems((prev) => [...prev, { ...EMPTY_COST }])}>
							<Plus className='w-4 h-4 mr-2' />
							{M.editAdd}
						</Button>

						<Button
							type='button'
							size='sm'
							disabled={mutation.isPending}
							onClick={handleSubmit}>
							{mutation.isPending ? (
								<>
									<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
									{M.editSaving}
								</>
							) : (
								<>
									<Save className='w-3.5 h-3.5 mr-2' />
									{M.editSave}
								</>
							)}
						</Button>
					</div>
				</>
			)}
		</section>
	);
}
