/**
 * Nhãn màn xác thực — đăng nhập, đăng ký, quên mật khẩu (`SCR-AUTH-01…03`)
 * — `WEB-001`.
 *
 * Bước 1 của `WEB-001`: tách chuỗi hiển thị ra đây để sau này đổi ngôn ngữ chỉ
 * phải sửa một chỗ (`LC-005` chưa cài `next-intl`). Không có chuỗi nào của
 * backend đặt ở đây — thông điệp lỗi nghiệp vụ hiện nguyên văn từ API.
 */
export const AUTH_MESSAGES = {
	appName: 'Phòng trọ VN',
	// Đăng nhập
	loginTitle: 'Đăng nhập',
	emailLabel: 'Email',
	passwordLabel: 'Mật khẩu',
	forgotPasswordLink: 'Quên mật khẩu?',
	loginButton: 'Đăng nhập',
	loggingIn: 'Đang đăng nhập',
	loginOr: 'HOẶC',
	loginWithGoogle: 'Tiếp tục với Google',
	noAccount: 'Chưa có tài khoản?',
	registerNow: 'Đăng kí ngay',
	welcome: 'Xin chào',
	loginFailed: 'Đăng nhập thất bại',
	googleLoginFailed: 'Đăng nhập Google thất bại',
	// Đăng ký
	registerTitle: 'Đăng ký',
	registerButton: 'Đăng ký',
	registering: 'Đang đăng ký…',
	registerFailed: 'Đăng ký thất bại',
	registerSuccess: 'Đăng ký thành công',
	haveAccount: 'Đã có tài khoản?',
	loginNow: 'Đăng nhập',
	fullNameLabel: 'Họ và tên',
	fullNamePlaceholder: 'Nguyễn Văn A',
	fullNameMin: 'Họ và tên ít nhất 2 kí tự',
	confirmPasswordLabel: 'Xác nhận mật khẩu',
	confirmPasswordPlaceholder: 'Nhập lại mật khẩu',
	passwordPlaceholder: 'Ít nhất 6 ký tự',
	passwordMinLength: 'Mật khẩu ít nhất 6 ký tự',
	passwordMismatch: 'Mật khẩu xác nhận không khớp',
	invalidEmail: 'Email không hợp lệ',
	roleLabel: 'Bạn là',
	roleRenter: 'Người thuê',
	roleLandlord: 'Chủ phòng',
	// Quên mật khẩu
	forgotTitle: 'Quên mật khẩu',
	doneTitle: 'Thành công!',
	enterEmailHint: 'Nhập email đã đăng ký để nhận mã xác nhận',
	sendCode: 'Gửi mã xác nhận',
	sendingCode: 'Đang gửi...',
	enterOtpHint: 'Nhập mã 6 số đã gửi đến',
	verifyCode: 'Xác nhận mã',
	verifyingCode: 'Đang xác nhận...',
	resendCode: 'Gửi lại mã',
	changeEmail: 'Đổi email',
	backToLogin: 'Quay lại đăng nhập',
	newPasswordHint: 'Tạo mật khẩu mới cho tài khoản của bạn',
	newPasswordLabel: 'Mật khẩu mới',
	resetPassword: 'Đặt lại mật khẩu',
	resettingPassword: 'Đang đặt lại...',
	doneHint:
		'Mật khẩu đã được đặt lại thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
	gotoLogin: 'Đi tới đăng nhập',
	// Thông báo
	invalidEmailToast: 'Vui lòng nhập email hợp lệ',
	codeSent: 'Mã xác nhận đã được gửi đến email của bạn',
	codeSendFailed: 'Không thể gửi mã xác nhận',
	needSixDigits: 'Vui lòng nhập đủ 6 số',
	codeValid: 'Mã xác nhận hợp lệ',
	codeInvalid: 'Mã xác nhận không hợp lệ hoặc đã hết hạn',
	resetSuccess: 'Đặt lại mật khẩu thành công!',
	resetFailed: 'Không thể đặt lại mật khẩu',
	loginRequired: 'Vui lòng đăng nhập',
	// Tab trang cá nhân (`SCR-USER-01`)
	tabPersonal: 'Thông tin cá nhân',
	tabSecurity: 'Bảo mật',
	tabNotifications: 'Thông báo',
	tabSavedRooms: 'Phòng đã lưu',
	tabSavedSearches: 'Bộ lọc đã lưu',
	tabDisputes: 'Khiếu nại',
	// `ENG-022`: tự xem điểm uy tín của mình
	tabTrust: 'Uy tín',
	// `ENG-039` — xác minh để nâng hạn mức đăng tin
	tabVerification: 'Xác minh',
	// Hạn mức đăng tin (`FR-ROOM-011`) — hiện trên `/post`
	quotaLabel: 'Hạn mức tin đang đăng',
	quotaRemaining: 'còn',
	quotaFull:
		'Bạn đã dùng hết hạn mức tin đang hiển thị. Xác minh tài khoản để nâng lên 10 tin, hoặc ẩn/đánh dấu đã cho thuê một tin cũ.',
	quotaUnverifiedHint:
		'Tài khoản chưa xác minh: tối đa 3 tin đang hiển thị. Xác minh ở trang cá nhân để nâng lên 10.',
} as const;
