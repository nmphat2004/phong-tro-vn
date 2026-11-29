// Dùng chung — tải ảnh lên Cloudinary qua `upload.api.ts` (FR-UPLOAD-007)
'use client';
import { useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import Image from 'next/image';
import { toast } from 'sonner';
import { uploadImage } from '@/lib/api/upload.api';
import { UPLOAD_MESSAGES as M } from '@/lib/messages/upload';

interface ImageUploaderProps {
	/** Link ảnh đã tải lên (đủ để gửi API). */
	value: string[];
	onChange: (urls: string[]) => void;
	/** Số ảnh tối đa — backend `ArrayMaxSize` của từng endpoint. */
	max?: number;
	/** Nhãn nút khi chưa có ảnh nào. */
	label?: string;
}

/**
 * Tải ảnh lên **trực tiếp**, thay vì bắt người dùng dán link.
 *
 * Vì sao đổi: các form trước (biên bản nhận phòng, phiếu sửa chữa) nhận **link**
 * ảnh. Người dùng thật không có link — ảnh nằm trong điện thoại. Nghĩa là phần
 * "đính kèm bằng chứng" trên giấy thì có, trên thực tế không ai dùng được.
 *
 * `BR-LEASH-009` / `BR-UPLOAD-002`: ảnh quá nhỏ bị backend từ chối; lỗi đó hiện
 * nguyên văn để người dùng biết phải chụp lại.
 */
export function ImageUploader({
	value,
	onChange,
	max = 6,
	label,
}: ImageUploaderProps) {
	const [uploading, setUploading] = useState(false);

	const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(event.target.files ?? []);
		if (files.length === 0) return;

		const room = max - value.length;
		if (room <= 0) {
			toast.error(M.tooMany);
			return;
		}

		try {
			setUploading(true);
			const uploaded: string[] = [];
			for (const file of files.slice(0, room)) {
				const result = await uploadImage(file);
				uploaded.push(result.url);
			}
			onChange([...value, ...uploaded]);
		} catch (error: unknown) {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.uploadFailed;
			toast.error(message);
		} finally {
			setUploading(false);
			// Cho phép chọn lại đúng file vừa chọn (input không tự reset)
			event.target.value = '';
		}
	};

	const remove = (url: string) => {
		onChange(value.filter((item) => item !== url));
	};

	return (
		<div className='space-y-2'>
			{value.length > 0 && (
				<ul className='flex flex-wrap gap-2'>
					{value.map((url) => (
						<li key={url} className='relative'>
							<Image
								src={url}
								width={80}
								height={80}
								alt=''
								className='w-20 h-20 object-cover rounded-lg border border-border'
							/>
							<button
								type='button'
								onClick={() => remove(url)}
								className='absolute -top-1.5 -right-1.5 rounded-full bg-card border border-border p-0.5'>
								<X className='w-3 h-3 text-destructive' />
							</button>
						</li>
					))}
				</ul>
			)}

			{value.length < max && (
				<label
					className={`inline-flex items-center gap-2 h-8 px-3 rounded-lg border border-border text-sm cursor-pointer hover:bg-secondary transition-colors ${
						uploading ? 'opacity-50 pointer-events-none' : ''
					}`}>
					{uploading ? (
						<Loader2 className='w-3.5 h-3.5 animate-spin' />
					) : (
						<Upload className='w-3.5 h-3.5' />
					)}
					{uploading ? M.uploading : (label ?? M.upload)}
					<input
						type='file'
						accept='image/*'
						multiple
						className='hidden'
						onChange={handleFiles}
					/>
				</label>
			)}

			<p className='text-[11px] text-muted-foreground'>
				{value.length}/{max} {M.countSuffix}
			</p>
		</div>
	);
}
