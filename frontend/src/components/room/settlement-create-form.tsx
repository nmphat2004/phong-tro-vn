// SCR-MONEY-05 — form LẬP bảng tất toán trả phòng (FR-LEASE-005)
// REQ: BR-LEASE-003 (số trả lại = cọc − nợ − hư hỏng đã có biên bản; không âm),
// BR-LEASE-005 (không trừ hư hỏng ngoài biên bản nhận phòng)
'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createSettlement } from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

/** Chuỗi thập phân tối đa 2 chữ số — khớp `MONEY_DECIMAL_PATTERN` của backend. */
const MONEY_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

interface DraftDamage {
	area: string;
	amount: string;
	note: string;
}

interface SettlementCreateFormProps {
	leaseId: string;
	isLandlord: boolean;
	/** Đã có biên bản nhận phòng cả hai xác nhận chưa — điều kiện để trừ hư hỏng. */
	moveInComplete: boolean;
}

/**
 * REQ: `FR-LEASE-005`. Trước đây web chỉ **xem** tất toán nên chủ phòng phải gọi
 * API bằng tay mới lập được.
 *
 * `BR-LEASE-005`: không có biên bản nhận phòng đã xác nhận thì **không lập được**
 * — form nói thẳng lý do thay vì để người dùng bấm rồi nhận lỗi 400.
 * `BR-LEASE-003`: tiền tính ở server, web chỉ gửi số nợ và các khoản hư hỏng.
 */
export function SettlementCreateForm({
	leaseId,
	isLandlord,
	moveInComplete,
}: SettlementCreateFormProps) {
	const queryClient = useQueryClient();
	const [unpaid, setUnpaid] = useState('');
	const [damages, setDamages] = useState<DraftDamage[]>([
		{ area: '', amount: '', note: '' },
	]);
	const [note, setNote] = useState('');

	const mutation = useMutation({
		mutationFn: () =>
			createSettlement(leaseId, {
				unpaidUtilities: unpaid.trim() || undefined,
				note: note.trim() || undefined,
				damages: damages
					.filter((item) => item.area.trim() !== '')
					.map((item) => ({
						area: item.area.trim(),
						amount: item.amount.trim(),
						note: item.note.trim() || undefined,
					})),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['settlement', leaseId] });
			toast.success(M.settleCreated);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.settleCreateError;
			toast.error(message);
		},
	});

	if (!isLandlord) return null;

	// `BR-LEASE-005`: thiếu biên bản thì chặn ngay trên web, kèm lý do
	if (!moveInComplete) {
		return (
			<p className='text-xs text-muted-foreground p-4 rounded-xl border border-dashed'>
				{M.settleNeedBasis}
			</p>
		);
	}

	const update = (index: number, patch: Partial<DraftDamage>) => {
		setDamages((prev) =>
			prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
		);
	};

	const handleSubmit = () => {
		if (unpaid.trim() && !MONEY_PATTERN.test(unpaid.trim())) {
			toast.error(M.settleAmountFormat);
			return;
		}

		const named = damages.filter((item) => item.area.trim() !== '');
		for (const item of named) {
			if (!MONEY_PATTERN.test(item.amount.trim())) {
				toast.error(M.settleNeedDamage);
				return;
			}
		}

		mutation.mutate();
	};

	return (
		<section className='p-5 rounded-2xl border border-border bg-card space-y-3'>
			<div>
				<h2 className='font-bold'>{M.settleCreateTitle}</h2>
				<p className='text-xs text-muted-foreground mt-1'>
					{M.settleCreateHint}
				</p>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.settleUnpaid}</Label>
				<Input
					value={unpaid}
					onChange={(event) => setUnpaid(event.target.value)}
					placeholder='0.00'
					inputMode='decimal'
				/>
			</div>

			<ul className='space-y-3'>
				{damages.map((item, index) => (
					<li
						// Dòng nhập không có id ổn định; thứ tự là danh tính
						key={index}
						className='rounded-xl border border-border/60 p-3 space-y-2'>
						<div className='flex gap-2'>
							<Input
								value={item.area}
								onChange={(event) =>
									update(index, { area: event.target.value })
								}
								placeholder={M.settleDamageArea}
							/>
							<Input
								value={item.amount}
								onChange={(event) =>
									update(index, { amount: event.target.value })
								}
								placeholder={M.settleDamageAmount}
								inputMode='decimal'
								className='w-32 shrink-0'
							/>
							{damages.length > 1 && (
								<Button
									type='button'
									variant='ghost'
									size='sm'
									onClick={() =>
										setDamages((prev) => prev.filter((_, i) => i !== index))
									}>
									<Trash2 className='w-4 h-4 text-destructive' />
								</Button>
							)}
						</div>
						<Input
							value={item.note}
							onChange={(event) => update(index, { note: event.target.value })}
							placeholder={M.settleNote}
						/>
					</li>
				))}
			</ul>

			<Button
				type='button'
				variant='outline'
				size='sm'
				onClick={() =>
					setDamages((prev) => [...prev, { area: '', amount: '', note: '' }])
				}>
				<Plus className='w-4 h-4 mr-2' />
				{M.settleAddDamage}
			</Button>

			<div>
				<Label className='block mb-1 text-xs'>{M.settleNote}</Label>
				<Textarea
					value={note}
					onChange={(event) => setNote(event.target.value)}
					className='min-h-[60px]'
				/>
			</div>

			<Button
				type='button'
				size='sm'
				disabled={mutation.isPending}
				onClick={handleSubmit}>
				{mutation.isPending ? (
					<>
						<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
						{M.settleCreating}
					</>
				) : (
					<>
						<Save className='w-3.5 h-3.5 mr-2' />
						{M.settleCreate}
					</>
				)}
			</Button>
		</section>
	);
}
