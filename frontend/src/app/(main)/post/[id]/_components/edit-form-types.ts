// SCR:ROOM-05 — kiểu dữ liệu riêng của form sửa tin
import type { UploadedImage } from '../../_components/room-form-schema';

/**
 * Ảnh trong form sửa tin: ảnh cũ đã có trên CDN (không có `File`) và ảnh mới
 * vừa chọn. Phân biệt bằng `isNew` để `onSubmit` chỉ tải lên ảnh mới — tải lại
 * ảnh cũ sẽ tạo bản trùng trên Cloudinary và phá `contentHash` (`BR-FRAUD-011`).
 */
export interface EditUploadedImage extends Omit<UploadedImage, 'file'> {
	file?: File;
	/** ETag cũ giữ nguyên khi gửi lại (không dùng để phát hiện trùng). */
	hash?: string;
	isNew: boolean;
}

/** Bốn bước của form sửa tin. */
export const EDIT_STEPS = [
	{ number: 1, title: 'Thông tin cơ bản' },
	{ number: 2, title: 'Mô tả & Tiện nghi' },
	{ number: 3, title: 'Hình ảnh' },
	{ number: 4, title: 'Xem trước & Cập nhật' },
];
