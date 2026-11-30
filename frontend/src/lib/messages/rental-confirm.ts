/**
 * Nhãn khối "xác nhận đã thuê" (`ENG-020`, `SCR-DASH-01`) — `WEB-001`.
 */
export const RENTAL_CONFIRM_MESSAGES = {
	title: 'Xác nhận đã cho thuê',
	hint: 'Đánh giá chỉ được gắn huy hiệu "đã thuê" khi bạn xác nhận người này đã thuê phòng.',
	empty: 'Không có đánh giá nào đang chờ bạn xác nhận.',
	confirm: 'Xác nhận đã thuê',
	confirming: 'Đang xác nhận…',
	confirmed: 'Đã xác nhận — đánh giá đã được gắn huy hiệu "đã thuê"',
	confirmFailed: 'Không xác nhận được',
	/** Nói rõ hậu quả — đây là cam kết công khai, không phải nút trang trí. */
	confirmNote:
		'Chỉ xác nhận khi người này thực sự đã thuê. Huy hiệu "đã thuê" là thông tin công khai mà người thuê khác dựa vào.',
	starSuffix: 'sao',
	pendingLabel: 'Chờ bạn xác nhận',
} as const;
