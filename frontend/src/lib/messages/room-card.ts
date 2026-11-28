/**
 * Nhãn của thẻ phòng (`room-card`) — `WEB-001` bước 1.
 *
 * Nhãn trạng thái ở đây ngắn hơn `ROOM_STATUS_LABELS` trong `@phongtro/shared-types`
 * vì thẻ phòng chỉ có hai trạng thái hiển thị (còn phòng / đã thuê) và cần chữ
 * ngắn cho vừa badge.
 */
export const ROOM_CARD_MESSAGES = {
	available: 'Còn phòng',
	rented: 'Đã thuê',
	/** Bản dạng lưới dùng câu đầy đủ hơn bản danh sách. */
	rentedLong: 'Đã cho thuê',
} as const;
