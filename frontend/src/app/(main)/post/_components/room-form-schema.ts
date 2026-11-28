// SCR:ROOM-04 — schema và tiện ích dùng riêng cho form đăng tin
import { z } from 'zod';

/**
 * Schema form đăng tin. Tiền giữ `number` trong form để hiển thị và tính,
 * nhưng đổi sang chuỗi thập phân ngay trước khi gọi API (`BR-MONEY-002`).
 */
export const roomSchema = z.object({
	title: z.string().min(5, 'Tiêu đề phải từ 5 ký tự trở lên'),
	roomType: z.string().min(1, 'Vui lòng chọn loại phòng'),
	address: z.string().min(5, 'Vui lòng nhập địa chỉ chi tiết'),
	price: z.coerce.number().min(100000, 'Giá thuê phải lớn hơn 100,000đ'),
	area: z.coerce.number().min(5, 'Diện tích phải từ 5m² trở lên'),
	floor: z.coerce.number().default(0),
	description: z.string().min(10, 'Mô tả phải từ 10 ký tự trở lên'),
	amenities: z.array(z.string()).default([]),
	rules: z.string().default(''),
	electricityCost: z.coerce.number().default(0),
	waterCost: z.coerce.number().default(0),
	// REQ: BR-MONEY-004 — đơn vị tiền nước, không có thì không cộng được
	waterChargeType: z.enum(['PER_M3', 'PER_MONTH']).default('PER_M3'),
	deposit: z.coerce.number().default(0),
	minStay: z.string().optional().default(''),
});

export type RoomFormData = z.infer<typeof roomSchema>;

/** `3500000` → `"3500000.00"`; `0` → `"0.00"` (BR-MONEY-002, ENG-004). */
export function toMoneyString(value: number | string | null | undefined): string {
	const text = String(value ?? 0).trim();
	if (text === '' || text === 'null' || text === 'undefined') return '0.00';
	return text.includes('.') ? text : `${text}.00`;
}

export interface UploadedImage {
	id: string;
	file: File;
	preview: string;
}
