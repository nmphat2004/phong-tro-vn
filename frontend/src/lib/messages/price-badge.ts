/**
 * Nhãn huy hiệu giá hợp lý (`SCR-ROOM-03`, `FR-PRICE-004`) — `WEB-001`.
 *
 * Nhãn **mức giá** không nằm ở đây: chúng do backend trả (`BR-PRICE-009` yêu cầu
 * nhãn đi cùng số mẫu và câu miễn trừ, nên phải cùng một nguồn).
 */
export const PRICE_BADGE_MESSAGES = {
	basedOn: 'Dựa trên',
	rooms: 'tin tương tự',
	computedAt: 'tính ngày',
	range: 'khoảng giá vùng',
	// Dùng trên thẻ tin trong danh sách (`ENG-026`)
	samplePrefix: 'dựa trên',
	disclaimerNote: 'Đây là ước lượng tham khảo, không phải định giá chính thức.',
} as const;
