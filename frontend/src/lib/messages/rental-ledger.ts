/**
 * Nhãn khối sổ xác minh "đã thuê" (`ENG-020`, `SCR-ROOM-07`, `WEB-001`).
 *
 * `BR-TRUST-002`: `CONTACTED` (chỉ nhắn tin) **không** phải đã thuê. Chữ ở đây nói
 * rõ điều đó để người đọc không hiểu nhầm số "chỉ nhắn tin" là số người đã thuê.
 */
export const RENTAL_LEDGER_MESSAGES = {
	title: 'Sổ xác minh đã thuê',
	verifiedSuffix: 'đã xác minh',
	bothConfirmed: 'Cả hai bên đã ký hợp đồng',
	landlordConfirmed: 'Chủ phòng xác nhận đã cho thuê',
	contactedOnly: 'Chỉ mới nhắn tin (chưa xác minh)',
	summary: '{total} đánh giá, trong đó {verified} có xác minh đã thuê.',
	lastConfirmed: 'Xác nhận gần nhất {date}.',
	contactedNote:
		'“Chỉ mới nhắn tin” nghĩa là người đánh giá đã liên hệ chủ phòng nhưng chưa có hợp đồng — không được tính là đã thuê.',
} as const;
