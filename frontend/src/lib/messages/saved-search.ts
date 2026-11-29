/**
 * Nhãn bộ lọc tìm kiếm đã lưu (`FR-REC-008`) — `WEB-001`.
 */
export const SAVED_SEARCH_MESSAGES = {
	title: 'Bộ lọc đã lưu',
	empty: 'Chưa lưu bộ lọc nào.',
	emptyHint:
		'Lưu bộ lọc để được báo khi có phòng mới khớp — tối đa một lần mỗi ngày.',
	save: 'Lưu bộ lọc này',
	nameLabel: 'Tên bộ lọc',
	namePlaceholder: 'Phòng Quận 1 dưới 4 triệu',
	saving: 'Đang lưu…',
	saved: 'Đã lưu bộ lọc',
	saveFailed: 'Không lưu được bộ lọc',
	remove: 'Xoá',
	removed: 'Đã xoá bộ lọc',
	toggleOn: 'Đang bật cảnh báo',
	toggleOff: 'Đang tắt cảnh báo',
	// BR-REC-003: nói rõ nhịp thông báo để người dùng không nghĩ là realtime
	notifyHint: 'Cảnh báo gộp, tối đa một lần mỗi ngày.',
	lastNotified: 'Báo gần nhất:',
	neverNotified: 'Chưa báo lần nào',
} as const;
