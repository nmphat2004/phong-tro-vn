// SCR:ROOM-05 — bước 3 của form sửa tin: ảnh cũ giữ nguyên, ảnh mới tải lên
'use client';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GripVertical, Upload, X } from 'lucide-react';
import type { EditUploadedImage } from './edit-form-types';

interface EditStepImagesProps {
	images: EditUploadedImage[];
	onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
	onRemove: (index: number) => void;
}

/**
 * REQ: BR-ROOM-002 (tin phải có ít nhất một ảnh; ảnh đầu là ảnh bìa).
 *
 * Khác bước ảnh của form đăng tin: ảnh cũ đã nằm trên CDN nên **không** tải lên
 * lại — tải lại sẽ tạo bản trùng và phá `contentHash` dùng để phát hiện ảnh trùng
 * (`BR-FRAUD-011`).
 */
export function EditStepImages({
	images,
	onUpload,
	onRemove,
}: EditStepImagesProps) {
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
						<label>Đã có {images.length} ảnh</label>
					</div>
					<div className='grid grid-cols-3 gap-4'>
						{images.map((image, index) => (
							<div key={image.preview} className='relative group'>
								<Image
									src={image.preview}
									width='200'
									height='200'
									alt={`Ảnh ${index + 1}`}
									className='w-full h-32 object-cover rounded-lg'
								/>
								<div className='absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2'>
									<span className='p-2 bg-card rounded-full'>
										<GripVertical className='w-4 h-4' />
									</span>
									<button
										type='button'
										onClick={() => onRemove(index)}
										className='p-2 bg-card rounded-full hover:scale-110 transition-transform'>
										<X className='w-4 h-4 text-destructive' />
									</button>
								</div>
								{index === 0 && (
									<Badge
										variant='secondary'
										className='absolute top-2 left-2 text-xs'>
										Ảnh bìa
									</Badge>
								)}
							</div>
						))}
					</div>
				</div>
			)}
		</div>
	);
}
