// SCR:ROOM-04 — một ô ảnh trong danh sách kéo-thả của form đăng tin
'use client';
import Image from 'next/image';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { UploadedImage } from './room-form-schema';

interface SortableImageItemProps {
	image: UploadedImage;
	index: number;
	onRemove: (index: number) => void;
}

/** Ảnh đứng đầu danh sách là ảnh bìa (`isPrimary` bên API). */
export const SortableImageItem = ({
	image,
	index,
	onRemove,
}: SortableImageItemProps) => {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
		useSortable({ id: image.id });

	const style = {
		transform: CSS.Transform.toString(transform),
		transition,
		opacity: isDragging ? 0.5 : 1,
		zIndex: isDragging ? 50 : ('auto' as const),
	};

	return (
		<div ref={setNodeRef} style={style} className='relative group'>
			<Image
				src={image.preview}
				width='200'
				height='200'
				alt={`Upload ${index + 1}`}
				className='w-full h-32 object-cover rounded-lg'
				draggable={false}
			/>
			<div className='absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2'>
				<button
					type='button'
					className='p-2 bg-card rounded-full hover:scale-110 transition-transform cursor-grab active:cursor-grabbing'
					{...attributes}
					{...listeners}>
					<GripVertical className='w-4 h-4' />
				</button>
				<button
					type='button'
					onClick={() => onRemove(index)}
					className='p-2 bg-card rounded-full hover:scale-110 transition-transform'>
					<X className='w-4 h-4 text-destructive' />
				</button>
			</div>
			{index === 0 && (
				<Badge variant='secondary' className='absolute top-2 left-2 text-xs'>
					Ảnh bìa
				</Badge>
			)}
		</div>
	);
};
