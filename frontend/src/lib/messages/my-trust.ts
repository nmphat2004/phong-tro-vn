/**
 * Nhãn khối **tổng hợp uy tín của chính mình** trong hồ sơ (`ENG-022`).
 *
 * Khác `messages/trust.ts` (dùng ở `landlord-trust-block` — khối người thuê xem
 * trên tin của chủ phòng): file này là góc nhìn của **chính chủ phòng**, nên chữ
 * hướng dẫn khác — giải thích phải làm gì để điểm cao hơn.
 *
 * `BR-TRUST-006`: luôn nói rõ **số mẫu** và **ngày tính**; thiếu mẫu thì không
 * hiện điểm.
 */
export const MY_TRUST_MESSAGES = {
	title: 'Điểm uy tín của bạn',
	hint: 'Người tìm phòng thấy điểm này trên tin của bạn. Điểm càng cao thì càng dễ được liên hệ.',
	loading: 'Đang tải điểm uy tín…',
	notEnoughTitle: 'Chưa đủ dữ liệu để tính điểm',
	notEnoughBody:
		'Cần ít nhất 3 đánh giá đã xác thực đã thuê. Hiện có {count}. Điểm chỉ được tính khi đủ mẫu — một con số từ 1–2 đánh giá là con số không đáng tin.',
	componentsTitle: 'Các thành phần',
	sampleNote: 'Dựa trên {count} mẫu · cập nhật {date}',
	historyTitle: 'Thay đổi gần đây',
	/** Mốc lịch sử lúc đó chưa đủ mẫu — `null` chứ không phải điểm 0. */
	historyNoScore: 'chưa đủ mẫu',
} as const;
