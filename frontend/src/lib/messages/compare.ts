/**
 * Nhãn trang so sánh phòng (`SCR-ROOM-09`, `FR-REC-009`) — `WEB-001`.
 */
export const COMPARE_MESSAGES = {
	title: 'So sánh phòng',
	empty: 'Chưa chọn phòng nào để so sánh.',
	emptyHint: 'Chọn tối đa 4 phòng từ danh sách để so sánh cạnh nhau.',
	maxReached: 'Chỉ so sánh được tối đa 4 phòng.',
	missingPrefix: 'Phòng không còn hiển thị:',
	// BR-REC-005: phải nói rõ VÌ SAO, không chỉ nói "không có"
	missingHint: 'Tin đã bị ẩn hoặc gỡ — không so sánh được nữa.',
	overflowPrefix: 'Bỏ qua vì vượt quá 4 phòng:',
	remove: 'Bỏ khỏi so sánh',
	// Tên dòng trong bảng
	rowPrice: 'Giá thuê',
	rowDeposit: 'Tiền cọc',
	rowMonthly: 'Tổng mỗi tháng (mức vừa)',
	rowArea: 'Diện tích',
	rowFloor: 'Tầng',
	rowRating: 'Đánh giá',
	rowCommute: 'Đi làm',
	rowAmenities: 'Tiện nghi',
	rowDistrict: 'Khu vực',
	notAvailable: '—',
	notDeclared: 'Tin chưa khai',
	reviewSuffix: 'đánh giá',
	floorSuffix: 'tầng',
	// Chọn phòng để so sánh, ngay trên danh sách (`ENG-034`)
	selectForCompare: 'So sánh',
	selectedForCompare: 'Đang so sánh',
	openCompare: 'Xem bảng so sánh',
	clearCompare: 'Bỏ hết',
	/** Nói rõ trần 4 — nếu không người dùng bấm phòng thứ 5 và không hiểu vì sao. */
	selectHint: 'Chọn tối đa 4 phòng để so sánh cạnh nhau.',
	/** ENG-034: nhãn ô tốt nhất của dòng. */
	bestMark: 'tốt nhất',
} as const;
