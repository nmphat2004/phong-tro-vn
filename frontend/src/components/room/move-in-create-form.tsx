// SCR-MONEY-03 — form LẬP biên bản nhận phòng (FR-LEASE-002)
// REQ: BR-LEASE-005 (biên bản + ảnh là chứng từ bắt buộc trước khi trừ cọc),
// BR-LEASE-009 (hư hỏng phải có ảnh)
'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploader } from '@/components/common/image-uploader';
import {
	createMoveIn,
	type MoveInItem,
} from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

/** Một dòng khu vực đang nhập; ảnh tải trực tiếp qua `ImageUploader`. */
interface DraftItem {
	area: string;
	condition: MoveInItem['condition'];
	note: string;
	imageUrls: string[];
}

const EMPTY_ITEM: DraftItem = {
	area: '',
	condition: 'GOOD',
	note: '',
	imageUrls: [],
};

interface MoveInCreateFormProps {
	leaseId: string;
	/** Chỉ chủ phòng lập biên bản; người thuê chỉ xác nhận. */
	isLandlord: boolean;
}

/**
 * REQ: `FR-LEASE-002`. Trước đây web chỉ **xem** biên bản nên chủ phòng phải gọi
 * API bằng tay mới lập được — tính năng coi như không dùng được.
 *
 * `BR-LEASE-005`: biên bản chỉ có giá trị khi **cả hai** bên xác nhận, nên form
 * nói rõ "chờ người thuê xác nhận" thay vì báo thành công chung chung.
 */
export function MoveInCreateForm({ leaseId, isLandlord }: MoveInCreateFormProps) {
	const queryClient = useQueryClient();
	const [items, setItems] = useState<DraftItem[]>([{ ...EMPTY_ITEM }]);
	const [electricity, setElectricity] = useState('');
	const [water, setWater] = useState('');
	const [note, setNote] = useState('');

	const mutation = useMutation({
		mutationFn: () =>
			createMoveIn(leaseId, {
				electricityReading: electricity.trim() || undefined,
				waterReading: water.trim() || undefined,
				note: note.trim() || undefined,
				items: items
					.filter((item) => item.area.trim() !== '')
					.map((item) => ({
						area: item.area.trim(),
						condition: item.condition,
						note: item.note.trim() || undefined,
						imageUrls: item.imageUrls,
					})),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['move-in', leaseId] });
			toast.success(M.moveInCreated);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.moveInCreateError;
			toast.error(message);
		},
	});

	if (!isLandlord) {
		return (
			<p className='text-xs text-muted-foreground p-4 rounded-xl border border-dashed'>
				{M.moveInCreateLandlordOnly}
			</p>
		);
	}

	const update = (index: number, patch: Partial<DraftItem>) => {
		setItems((prev) =>
			prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
		);
	};

	const handleSubmit = () => {
		const named = items.filter((item) => item.area.trim() !== '');
		if (named.length === 0) {
			toast.error(M.moveInNeedArea);
			return;
		}
		mutation.mutate();
	};

	return (
		<section className='p-5 rounded-2xl border border-border bg-card space-y-3'>
			<div>
				<h2 className='font-bold'>{M.moveInCreateTitle}</h2>
				<p className='text-xs text-muted-foreground mt-1'>
					{M.moveInCreateHint}
				</p>
			</div>

			<div className='grid grid-cols-2 gap-3'>
				<div>
					<Label className='block mb-1 text-xs'>{M.moveInElectricity}</Label>
					<Input
						value={electricity}
						onChange={(event) => setElectricity(event.target.value)}
						placeholder='0'
					/>
				</div>
				<div>
					<Label className='block mb-1 text-xs'>{M.moveInWater}</Label>
					<Input
						value={water}
						onChange={(event) => setWater(event.target.value)}
						placeholder='0'
					/>
				</div>
			</div>

			<ul className='space-y-3'>
				{items.map((item, index) => (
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
								placeholder={M.moveInArea}
							/>
							<select
								value={item.condition}
								onChange={(event) =>
									update(index, {
										condition: event.target.value as MoveInItem['condition'],
									})
								}
								className='h-9 rounded-lg border border-border bg-input-background px-2 text-sm shrink-0'>
								<option value='GOOD'>{M.conditionGood}</option>
								<option value='MINOR_WEAR'>{M.conditionMinorWear}</option>
								<option value='DAMAGED'>{M.conditionDamaged}</option>
							</select>
							{items.length > 1 && (
								<Button
									type='button'
									variant='ghost'
									size='sm'
									onClick={() =>
										setItems((prev) => prev.filter((_, i) => i !== index))
									}>
									<Trash2 className='w-4 h-4 text-destructive' />
								</Button>
							)}
						</div>

						<Input
							value={item.note}
							onChange={(event) => update(index, { note: event.target.value })}
							placeholder={M.moveInNote}
						/>

						{/* REQ: BR-LEASE-009 — hư hỏng cần ảnh làm bằng chứng. Tải trực
						    tiếp thay vì dán link: người dùng thật giữ ảnh trong điện
						    thoại, không có link để dán. */}
						{item.condition !== 'GOOD' && (
							<div>
								<ImageUploader
									value={item.imageUrls}
									onChange={(urls) => update(index, { imageUrls: urls })}
									max={4}
									label={M.moveInUploadImage}
								/>
								<p className='text-[11px] text-muted-foreground mt-1'>
									{M.moveInNeedImage}
								</p>
							</div>
						)}
					</li>
				))}
			</ul>

			<Button
				type='button'
				variant='outline'
				size='sm'
				onClick={() => setItems((prev) => [...prev, { ...EMPTY_ITEM }])}>
				<Plus className='w-4 h-4 mr-2' />
				{M.moveInAddItem}
			</Button>

			<div>
				<Label className='block mb-1 text-xs'>{M.moveInNote}</Label>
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
						{M.moveInCreating}
					</>
				) : (
					<>
						<Save className='w-3.5 h-3.5 mr-2' />
						{M.moveInCreate}
					</>
				)}
			</Button>
		</section>
	);
}
