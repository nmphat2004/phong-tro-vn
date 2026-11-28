// SCR:ROOM-04 — bước 3 của form đăng tin: tải và sắp xếp ảnh
'use client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Upload } from 'lucide-react';
import {
	DndContext,
	closestCenter,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
	type DragEndEvent,
} from '@dnd-kit/core';
import {
	SortableContext,
	arrayMove,
	rectSortingStrategy,
	sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { SortableImageItem } from './sortable-image-item';
import type { UploadedImage } from './room-form-schema';

interface StepImagesProps {
	dndId: string;
	images: UploadedImage[];
	onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
	onRemove: (index: number) => void;
	onReorder: (images: UploadedImage[]) => void;
}

/**
 * REQ: BR-ROOM-002 (tin phải có ít nhất một ảnh; ảnh đầu là ảnh bìa)
 */
export function StepImages({
	dndId,
	images,
	onUpload,
	onRemove,
	onReorder,
}: StepImagesProps) {
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
	);

	const handleDragEnd = (event: DragEndEvent) => {
		const { active, over } = event;
		if (!over || active.id === over.id) return;

		const oldIndex = images.findIndex((image) => image.id === active.id);
		const newIndex = images.findIndex((image) => image.id === over.id);
		if (oldIndex < 0 || newIndex < 0) return;

		onReorder(arrayMove(images, oldIndex, newIndex));
	};

	return (
		<div className='space-y-6'>
			<h2 className='text-2xl font-bold'>Hình ảnh</h2>

			<div>
				<Label
					htmlFor='image-upload'
					className='block border-2 border-dashed border-border rounded-xl p-12 text-center cursor-pointer hover:bg-secondary transition-colors'>
					<Upload className='w-12 h-12 mx-auto mb-4 text-muted-foreground' />
					<p className='mb-2'>Kéo thả hình ảnh vào đây hoặc nhấn để chọn</p>
					<p className='text-sm text-muted-foreground'>Tối thiểu 1 ảnh</p>
					<Input
						id='image-upload'
						type='file'
						multiple
						accept='image/*'
						className='hidden'
						onChange={onUpload}
					/>
				</Label>
			</div>

			{images.length > 0 && (
				<div>
					<div className='flex items-center justify-between mb-3'>
						<label>Đã tải lên {images.length} ảnh</label>
						<p className='text-sm text-muted-foreground'>
							🖐️ Kéo để sắp xếp · Ảnh đầu tiên là ảnh bìa
						</p>
					</div>
					<DndContext
						id={dndId}
						sensors={sensors}
						collisionDetection={closestCenter}
						onDragEnd={handleDragEnd}>
						<SortableContext
							items={images.map((image) => image.id)}
							strategy={rectSortingStrategy}>
							<div className='grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4'>
								{images.map((image, index) => (
									<SortableImageItem
										key={image.id}
										image={image}
										index={index}
										onRemove={onRemove}
									/>
								))}
							</div>
						</SortableContext>
					</DndContext>
				</div>
			)}
		</div>
	);
}
