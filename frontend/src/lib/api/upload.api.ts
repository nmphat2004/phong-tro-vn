import api from '../axios';

/**
 * Kết quả upload một ảnh.
 *
 * `BR-FRAUD-011`: `contentHash` là băm **nội dung gốc** — thứ duy nhất dùng để
 * phát hiện ảnh trùng. ETag (`hash`) sinh trên bản đã nén nên ảnh cắt lại vẫn
 * lọt. Trước đây web không nhận `contentHash` nên cột trong CSDL luôn rỗng và
 * luật chống trùng ảnh không bao giờ chạy.
 *
 * `FR-UPLOAD-007`: `exifMissing` cho biết ảnh không có EXIF — dấu hiệu ảnh chụp
 * màn hình hoặc tải về. Chỉ là **cờ**; toạ độ GPS không bao giờ rời backend
 * (`BR-UPLOAD-001`).
 */
export interface UploadedImageResult {
	url: string;
	hash: string;
	contentHash: string;
	exifMissing: boolean;
}

interface UploadResponse {
	urls: string[];
	hashes: string[];
	contentHashes?: string[];
	exifMissing?: boolean[];
}

export const uploadImage = async (file: File): Promise<UploadedImageResult> => {
	const formData = new FormData();
	formData.append('files', file);

	const res = await api.post<UploadResponse>('/upload/images', formData);

	return {
		url: res.data.urls[0],
		hash: res.data.hashes[0] || '',
		contentHash: res.data.contentHashes?.[0] || '',
		exifMissing: res.data.exifMissing?.[0] ?? false,
	};
};
