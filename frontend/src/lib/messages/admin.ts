/**
 * Nhãn khu quản trị (`/admin/*`, `SCR-ADMIN-01…05`) — `WEB-001`.
 *
 * Bước 1 của `WEB-001`: tách chuỗi hiển thị ra đây. Nhãn trạng thái phòng và
 * báo cáo **không** nằm ở đây — chúng đã có trong gói dùng chung
 * (`@phongtro/shared-types`, `API-002`) để backend và web nói cùng một câu.
 */
export const ADMIN_MESSAGES = {
	// Dùng chung
	riskHigh: 'Nguy cơ cao',
	riskSuspect: 'Nghi ngờ',
	riskSafe: 'An toàn',
	noComment: 'Không có nhận xét',
	roomDeleted: 'Phòng đã xóa',
	noDuplicate: 'Không trùng',
	total: 'tổng',
	// Người dùng
	usersTitle: 'Quản lý người dùng',
	userStatusUpdated: 'Cập nhật trạng thái người dùng thành công',
	userStatusFailed: 'Lỗi khi cập nhật trạng thái',
	verifyUpdated: 'Cập nhật trạng thái xác thực thành công',
	verifyFailed: 'Lỗi khi cập nhật trạng thái xác thực',
	roleLandlord: 'Chủ trọ',
	roleRenter: 'Người thuê',
	unverify: 'Bỏ xác thực',
	verify: '✓ Xác thực',
	unlock: 'Mở khóa',
	lock: 'Khóa',
	// Tin đăng
	roomsTitle: 'Quản lý tin đăng',
	roomStatusUpdated: 'Cập nhật trạng thái phòng thành công',
	roomDeletedOk: 'Đã xóa phòng khỏi hệ thống',
	statusAvailable: 'Đang hoạt động',
	statusPending: 'Chờ duyệt',
	statusHidden: 'Đã ẩn',
	statusRented: 'Đã thuê',
	statusVisible: 'Đang hiển thị',
	statusPendingReview: 'Chờ kiểm duyệt',
	duplicateWith: 'Trùng ảnh với:',
	approve: 'Duyệt',
	rejectHide: 'Từ chối / Ẩn',
	hide: 'Ẩn',
	show: 'Hiện',
	delete: 'Xóa',
	confirmDeleteRoom: 'Bạn có chắc chắn muốn xóa tin đăng này?',
	// Đánh giá
	reviewsTitle: 'Kiểm duyệt đánh giá',
	filterAll: 'Tất cả',
	filterFlagged: 'Nghi ngờ',
	filterPositive: 'Tích cực',
	filterNegative: 'Tiêu cực',
	reviewStatusUpdated: 'Cập nhật trạng thái đánh giá thành công',
	reviewDeletedOk: 'Đã xóa đánh giá',
	sentimentPositive: 'Tích cực',
	sentimentNegative: 'Tiêu cực',
	sentimentNeutral: 'Trung lập',
	unpublish: 'Bỏ duyệt',
	publish: 'Duyệt',
	confirmDeleteReview: 'Xóa vĩnh viễn đánh giá này?',
	// Tổng quan
	dashboardTitle: 'Tổng quan',
	statTotalRooms: 'Tổng số tin đăng',
	statTotalUsers: 'Tổng số người dùng',
	statPendingReports: 'Báo cáo chờ duyệt',
	statFakeReviews: 'Đánh giá giả mạo',
	pendingRooms: 'Tin đăng chờ duyệt',
} as const;
