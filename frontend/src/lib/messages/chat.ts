/**
 * Nhãn màn trò chuyện (`SCR-CHAT-01`) — `WEB-001`.
 *
 * Bước 1 của `WEB-001`: tách chuỗi hiển thị ra đây. Chưa cài `next-intl`
 * (`LC-005`), nên đây là hằng số chứ không phải hàm dịch.
 */
export const CHAT_MESSAGES = {
	title: 'Tin nhắn',
	searchPlaceholder: 'Tìm kiếm cuộc trò chuyện...',
	empty: 'Chưa có cuộc trò chuyện nào',
	emptyHint: 'Vào trang phòng và bấm "Nhắn tin ngay" để bắt đầu.',
	loginToChat: 'Đăng nhập để xem tin nhắn',
	roomFallback: 'Phòng',
	userFallback: 'Người dùng',
	startConversation: 'Bắt đầu cuộc trò chuyện',
	openFailed: 'Không thể mở cuộc trò chuyện',
	sendFailed: 'Không thể gửi tin nhắn. Vui lòng thử lại.',
	loading: 'Đang tải tin nhắn…',
	backToList: 'Danh sách',
	online: 'Đang hoạt động',
	offline: 'Không hoạt động',
	messagePlaceholder: 'Nhập tin nhắn...',
} as const;
