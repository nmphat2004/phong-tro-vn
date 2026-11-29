// SCR:ROOM-04 — khối "Soạn từ ảnh": AI đề xuất bản nháp, người sửa rồi mới đăng
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
	draftRoomFromImages,
	type RoomDraft,
	type RoomDraftField,
} from '@/lib/api/room.api';
import type { DraftTargetField, RoomFormData } from './room-form-schema';

interface DraftFromImagesPanelProps {
	/**
	 * Ảnh người dùng đã chọn. `file` có thể vắng với ảnh cũ của tin đang sửa
	 * (`SCR-ROOM-05`): ảnh đó đã nằm trên CDN, không gửi lại được cho máy đọc.
	 */
	images: { id: string; preview: string; file?: File }[];
	amenitiesList: { value: string; label: string }[];
	/** Chỉ điền vào ô còn trống — không ghi đè thứ chủ phòng đã tự gõ. */
	filledFields: DraftTargetField[];
	onApply: (patch: Partial<RoomFormData>) => void;
}

/** Trường AI đề xuất có gắn được vào form không. */
function appliesTo(draft: RoomDraftField, filled: DraftTargetField[]) {
	const target = draft.field === 'type' ? 'roomType' : draft.field;
	return !filled.includes(target);
}

/**
 * REQ: BR-ROOM-013, ADR-012 (máy đề xuất — chủ phòng sửa và tự bấm đăng; nút
 * này KHÔNG đăng tin), BR-ROOM-014 (giá/cọc/địa chỉ do người tự điền),
 * BR-DATA-011 (nói rõ ảnh gửi ra Google trước khi bấm).
 */
export function DraftFromImagesPanel({
	images,
	amenitiesList,
	filledFields,
	onApply,
}: DraftFromImagesPanelProps) {
	const [draft, setDraft] = useState<RoomDraft | null>(null);
	const [isLoading, setIsLoading] = useState(false);

	const handleDraft = async () => {
		// Chỉ ảnh vừa chọn mới có `File` để gửi — ảnh cũ của tin đang sửa đã ở CDN
		const files = images
			.map((image) => image.file)
			.filter((file): file is File => Boolean(file));

		if (files.length === 0) {
			toast.error('Bạn tải ảnh phòng lên trước đã, máy cần ảnh để đọc.');
			return;
		}

		try {
			setIsLoading(true);
			const result = await draftRoomFromImages(files.slice(0, 6));
			setDraft(result);
			if (!result.aiUsed) {
				toast.warning(
					'Máy chưa soạn được bản nháp lần này. Bạn vẫn đăng tin bằng cách gõ tay bình thường.'
				);
			}
		} catch {
			toast.error('Không gọi được máy soạn nháp. Bạn thử lại sau nhé.');
		} finally {
			setIsLoading(false);
		}
	};

	const handleApply = (field: RoomDraftField) => {
		if (field.field === 'type') {
			onApply({ roomType: String(field.value) });
			return;
		}
		if (field.field === 'amenities') {
			// Chỉ nhận tiện nghi có trong danh mục — BE đã lọc theo `Amenity` thật
			const names = (field.value as string[]).filter((name) =>
				amenitiesList.some((item) => item.value === name)
			);
			onApply({ amenities: names });
			return;
		}
		if (field.field === 'area') {
			onApply({ area: Number(field.value) });
			return;
		}
		if (field.field === 'title') {
			onApply({ title: String(field.value) });
			return;
		}
		onApply({ description: String(field.value) });
	};

	return (
		<div className='rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3'>
			<div className='flex items-start justify-between gap-3'>
				<div>
					<h3 className='font-semibold flex items-center gap-2'>
						<Sparkles className='w-4 h-4 text-primary' />
						Soạn từ ảnh
					</h3>
					<p className='text-xs text-muted-foreground mt-1'>
						Máy đọc ảnh rồi gợi ý tiêu đề, mô tả, loại phòng và tiện nghi.
						Bạn xem lại, sửa rồi tự bấm đăng — máy không tự đăng tin.
					</p>
				</div>
				<Button
					type='button'
					variant='outline'
					onClick={handleDraft}
					disabled={isLoading}>
					{isLoading ? (
						<Loader2 className='w-4 h-4 animate-spin' />
					) : (
						<Sparkles className='w-4 h-4' />
					)}
					<span className='ml-2'>Soạn nháp</span>
				</Button>
			</div>

			{draft && (
				<div className='space-y-3'>
					{/* BR-DATA-011: nguyên văn câu backend trả, không tự viết lại */}
					<p className='text-xs text-muted-foreground border-l-2 border-primary/40 pl-3'>
						{draft.notice}
					</p>

					{draft.fields.length > 0 && (
						<ul className='space-y-2'>
							{draft.fields.map((field) => (
								<li
									key={field.field}
									className='flex items-start justify-between gap-3 rounded-lg bg-card p-3'>
									<div className='min-w-0'>
										<div className='flex items-center gap-2'>
											<span className='text-xs font-semibold text-primary'>
												gợi ý
											</span>
											<span className='text-sm font-medium'>{field.label}</span>
										</div>
										<p className='text-sm text-muted-foreground mt-1 break-words'>
											{Array.isArray(field.value)
												? field.value.join(', ')
												: String(field.value)}
										</p>
									</div>
									{appliesTo(field, filledFields) ? (
										<Button
											type='button'
											size='sm'
											variant='secondary'
											onClick={() => handleApply(field)}>
											Dùng
										</Button>
									) : (
										<span className='text-xs text-muted-foreground shrink-0'>
											đã điền
										</span>
									)}
								</li>
							))}
						</ul>
					)}

					{/* BR-ROOM-014: nói rõ trường nào máy KHÔNG điền, kèm lý do */}
					<div className='rounded-lg bg-card p-3'>
						<p className='text-sm font-medium'>Bạn tự điền các mục sau:</p>
						<ul className='mt-2 space-y-1'>
							{draft.withheld.map((item) => (
								<li key={item.field} className='text-xs text-muted-foreground'>
									<span className='font-semibold text-foreground'>
										{item.label}:
									</span>{' '}
									{item.reason}
								</li>
							))}
						</ul>
					</div>
				</div>
			)}
		</div>
	);
}
