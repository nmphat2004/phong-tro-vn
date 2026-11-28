/**
 * Nhãn tiếng Việt của màn **bảng điều khiển chủ phòng** (`/dashboard`,
 * `SCR-ROOM-06`).
 *
 * `WEB-001` bước 1: chuỗi hiển thị tách khỏi component. Chưa cài `next-intl`
 * (`LC-005` đã hoãn), nên đây là hằng có kiểu, không phải file dịch.
 */

export const DASHBOARD_MESSAGES = {
	title: 'Tin đăng của tôi',
	subtitle: 'Quản lý tin đang cho thuê và hội thoại với người thuê',
	tabListings: 'Tin đăng',
	tabConversations: 'Hội thoại',
	filterAll: 'Tất cả',
	filterAvailable: 'Đang hiển thị',
	filterHidden: 'Đang ẩn',
	filterRented: 'Đã cho thuê',
	filterPending: 'Chờ duyệt',
	emptyListings: 'Bạn chưa có tin đăng nào',
	emptyListingsHint: 'Đăng tin đầu tiên để bắt đầu cho thuê phòng',
	emptyConversations: 'Chưa có hội thoại nào',
	actionView: 'Xem tin',
	actionEdit: 'Chỉnh sửa',
	actionHide: 'Ẩn tin',
	actionShow: 'Hiện tin',
	actionMarkRented: 'Đánh dấu đã thuê',
	actionDelete: 'Xóa tin',
	statusUpdated: 'Đã cập nhật trạng thái tin đăng',
	statusUpdateFailed: 'Không thể cập nhật trạng thái',
	deleteConfirmTitle: 'Xóa tin đăng?',
	deleteConfirmDescription:
		'Tin đăng và toàn bộ đánh giá, hội thoại liên quan sẽ bị xóa vĩnh viễn.',
	deleteConfirmOk: 'Xóa',
	deleteConfirmCancel: 'Hủy',
	deleted: 'Đã xóa tin đăng',
	deleteFailed: 'Không thể xóa tin đăng',
} as const;
