/**
 * Nhãn màn quản lý báo cáo của admin (`SCR-ADMIN-05`) — `WEB-001` bước 1.
 *
 * Nhãn **trạng thái** không nằm ở đây: chúng lấy từ `REPORT_STATUS_LABELS`
 * trong `@phongtro/shared-types` để hai app dùng chung một nguồn (`API-002`).
 */
export const ADMIN_REPORTS_MESSAGES = {
	pageTitle: 'Quản lý báo cáo',
	tabAll: 'Tất cả',
	empty: 'Không có báo cáo nào trong danh mục này',
	// Cột bảng
	columnRoom: 'Phòng',
	columnReporter: 'Người báo cáo',
	columnReason: 'Lý do',
	columnDate: 'Ngày báo cáo',
	columnStatus: 'Trạng thái',
	columnActions: 'Hành động',
	roomDeleted: 'Phòng đã bị xóa',
	statusPending: 'Đang chờ',
	statusResolved: 'Đã duyệt',
	statusDismissed: 'Bỏ qua',
	reopen: 'Mở lại',
	// Nút hành động
	hideRoom: 'Ẩn phòng',
	hideRoomTitle: 'Ẩn phòng & đánh dấu đã xử lý',
	deleteRoom: 'Xóa phòng',
	deleteRoomTitle: 'Xóa vĩnh viễn phòng',
	dismiss: 'Bỏ qua',
	dismissTitle: 'Bỏ qua báo cáo',
	// Thông báo
	statusUpdated: 'Cập nhật trạng thái báo cáo thành công',
	roomHidden: 'Đã ẩn phòng khỏi hệ thống',
	roomRemoved: 'Đã xóa phòng khỏi hệ thống',
	roomShown: 'Đã hiện lại phòng',
	confirmDelete:
		'Bạn có chắc muốn XÓA VĨNH VIỄN phòng này? Hành động không thể hoàn tác.',
} as const;
