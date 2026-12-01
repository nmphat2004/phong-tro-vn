'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

/**
 * Xem ảnh phóng to ngay tại chỗ (`WEB-009`, `BR-LEASE-009`).
 *
 * **Vì sao cần:** ảnh hiện trạng trong phiếu sửa chữa là **bằng chứng** khi tranh
 * chấp "sửa rồi hay chưa". Trước đây bấm vào là mở tab mới, phải đóng tab rồi quay
 * lại đúng phiếu vừa xem — với 4–5 ảnh so sánh trước/sau thì mất ngữ cảnh liên tục,
 * đúng lúc người dùng đang cần đối chiếu.
 *
 * Dùng `<dialog>`-style tự vẽ thay vì thư viện ngoài: repo chưa có thư viện lightbox
 * và `AGENTS.md` nói hỏi trước khi thêm gói.
 */
export function ImageLightbox({
	urls,
	initialIndex = 0,
	onClose,
}: {
	urls: string[];
	initialIndex?: number;
	onClose: () => void;
}) {
	const [index, setIndex] = useState(initialIndex);
	const total = urls.length;

	/** Đi vòng: ảnh cuối → ảnh đầu, để không phải bấm ngược nhiều lần. */
	const go = useCallback(
		(step: number) => setIndex((current) => (current + step + total) % total),
		[total]
	);

	/** Phím mũi tên và Esc — người dùng đang so ảnh thường dùng bàn phím. */
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') onClose();
			if (event.key === 'ArrowRight') go(1);
			if (event.key === 'ArrowLeft') go(-1);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [go, onClose]);

	if (total === 0) return null;

	return (
		<div
			role='dialog'
			aria-modal='true'
			aria-label='Xem ảnh'
			className='fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4'
			onClick={onClose}>
			<button
				type='button'
				onClick={onClose}
				aria-label='Đóng'
				className='absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white'>
				<X className='w-5 h-5' />
			</button>

			{/* Dừng lan sự kiện: bấm vào ảnh không được đóng hộp */}
			<div
				className='relative max-w-4xl w-full'
				onClick={(event) => event.stopPropagation()}>
				<Image
					src={urls[index]}
					alt={`Ảnh ${index + 1}/${total}`}
					width={1200}
					height={900}
					className='w-full h-auto max-h-[85vh] object-contain rounded-lg'
					priority
				/>

				{total > 1 && (
					<>
						<button
							type='button'
							onClick={() => go(-1)}
							aria-label='Ảnh trước'
							className='absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white'>
							<ChevronLeft className='w-6 h-6' />
						</button>
						<button
							type='button'
							onClick={() => go(1)}
							aria-label='Ảnh sau'
							className='absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white'>
							<ChevronRight className='w-6 h-6' />
						</button>
						<p className='absolute bottom-2 left-1/2 -translate-x-1/2 text-xs text-white/80'>
							{index + 1} / {total}
						</p>
					</>
				)}
			</div>
		</div>
	);
}
