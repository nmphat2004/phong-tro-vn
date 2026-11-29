/**
 * Nhãn khối xác minh tài khoản (`ENG-039`, `BR-ROOM-012`) — `WEB-001`.
 */
export const VERIFICATION_MESSAGES = {
	title: 'Xác minh tài khoản',
	hint: 'Xác minh email để nâng hạn mức đăng tin từ 3 lên 10 tin đang hiển thị.',
	verifiedTitle: 'Tài khoản đã xác minh',
	verifiedHint: 'Bạn có hạn mức 10 tin đang hiển thị.',
	emailLabel: 'Email nhận mã',
	sendCode: 'Gửi mã xác minh',
	sending: 'Đang gửi…',
	codeSent: 'Đã gửi mã xác minh tới email của bạn',
	sendFailed: 'Không gửi được mã xác minh',
	codeLabel: 'Mã xác minh (6 số)',
	confirm: 'Xác nhận',
	confirming: 'Đang xác nhận…',
	confirmed: 'Xác minh thành công! Hạn mức của bạn đã nâng lên 10 tin.',
	confirmFailed: 'Mã xác minh không đúng hoặc đã hết hạn',
	needCode: 'Vui lòng nhập đủ 6 số',
	currentLimit: 'Hạn mức hiện tại',
	limitUnit: 'tin đang hiển thị',
	loading: 'Đang tải trạng thái xác minh…',
	loadFailed: 'Không tải được trạng thái xác minh.',
	/** Nói rõ vì sao xác minh mới mở hạn mức — không để người dùng đoán. */
	whyHint:
		'Hạn mức thấp cho tài khoản chưa xác minh để giảm tin rác. Xác minh xong bạn đăng được nhiều hơn.',
} as const;
