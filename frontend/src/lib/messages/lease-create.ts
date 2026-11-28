/**
 * Nhãn form tạo hợp đồng thuê (`SCR-DASH-01`, `FR-LEASE-001`) — `WEB-001`.
 */
export const LEASE_CREATE_MESSAGES = {
	dialogTitle: 'Tạo hợp đồng thuê',
	menuItem: 'Tạo hợp đồng thuê',
	pickRenter: 'Người thuê',
	renterPlaceholder: 'Chọn người đã nhắn tin cho tin này',
	noRenters: 'Chưa có ai nhắn tin cho tin này. Hợp đồng cần người thuê đã liên hệ trước.',
	startDate: 'Ngày bắt đầu',
	months: 'Kỳ hạn (tháng)',
	occupants: 'Số người ở',
	terms: 'Điều khoản riêng (mỗi dòng một điều)',
	termsPlaceholder: 'Không nuôi thú cưng',
	submit: 'Tạo hợp đồng',
	submitting: 'Đang tạo…',
	cancel: 'Hủy',
	success: 'Đã tạo hợp đồng',
	error: 'Không tạo được hợp đồng',
	monthlyRentHint: 'Tiền thuê và tiền cọc lấy theo tin đăng, không nhập tay.',
	depositWarning:
		'Cọc trên 2 tháng phải ghi lý do trong điều khoản riêng (BR-LEASE-002).',
	openContract: 'Mở hợp đồng',
} as const;
