/**
 * Nhãn màn mặt bằng giá và điện nước theo quận (`SCR-ANALYTICS-04`) — `WEB-001`.
 */
export const PRICES_MESSAGES = {
	title: 'Mặt bằng giá theo quận',
	hint: 'Giá thuê và đơn giá điện nước để so trước khi hỏi chủ phòng — không phải định giá chính thức.',
	district: 'Quận/Huyện',
	electricity: 'Điện',
	water: 'Nước',
	median: 'Phổ biến nhất',
	range: 'Khoảng phổ biến',
	samplePrefix: 'Tính từ',
	sampleSuffix: 'hộ',
	period: 'Kỳ',
	computedAt: 'Tính ngày',
	// BR-MONEY-011: dưới 30 hộ thì KHÔNG công bố số
	notEnoughTitle: 'Chưa đủ dữ liệu để công bố',
	notEnoughHint:
		'Cần tối thiểu 30 hộ cùng quận để con số có nghĩa. Chúng tôi không đoán thay bạn.',
	positionTitle: 'So với mặt bằng',
	positionBelow: 'Thấp hơn khoảng phổ biến',
	positionWithin: 'Trong khoảng phổ biến',
	positionAbove: 'Cao hơn khoảng phổ biến',
	yourPrice: 'Đơn giá của bạn',
	checkPrice: 'Kiểm tra đơn giá của bạn',
	pricePlaceholder: 'Ví dụ 4000',
	check: 'So với mặt bằng',
	loadingFailed: 'Không tải được mặt bằng giá của quận này.',
	backToRooms: 'Xem tin đang cho thuê',
} as const;
