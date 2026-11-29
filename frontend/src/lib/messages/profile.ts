/**
 * Nhãn trang cá nhân và các tab con (`SCR-USER-01`, `WEB-001`).
 *
 * Bước 1 của `WEB-001`: tách chuỗi hiển thị ra đây. Nhãn tab chính nằm ở
 * `messages/auth.ts` (`tabPersonal`…) vì cùng nhóm màn xác thực/người dùng.
 *
 * Không đưa thông điệp lỗi nghiệp vụ của backend vào: chúng hiện nguyên văn từ
 * API (`error.response?.data?.message || …`), nguồn sự thật ở backend.
 */
export const PROFILE_MESSAGES = {
	// Hồ sơ cá nhân
	fullNameMin: 'Họ và tên ít nhất 2 kí tự',
	phoneInvalid: 'Số điện thoại phải có 10 số',
	updateSuccess: 'Cập nhật thành công',
	updateSuccessRole: 'Cập nhật thành công! Bạn đã chuyển sang',
	updateFailed: 'Cập nhật thất bại',
	avatarTypeInvalid: 'Chỉ hỗ trợ file ảnh (jpg, jpeg, png, webp)',
	avatarTooLarge: 'Kích thước file không được vượt quá 5MB',
	avatarSuccess: 'Cập nhật ảnh đại diện thành công',
	avatarFailed: 'Cập nhật ảnh đại diện thất bại',
	roleRenter: 'Người thuê',
	roleLandlord: 'Chủ trọ',
	uploadingAvatar: 'Đang tải lên...',
	changeAvatar: 'Đổi ảnh đại diện',
	update: 'Cập nhật',
	// Bảo mật
	needCurrentPassword: 'Vui lòng nhập mật khẩu hiện tại',
	newPasswordMin: 'Mật khẩu mới ít nhất 6 ký tự',
	needConfirmPassword: 'Vui lòng xác nhận mật khẩu',
	newPasswordMustDiffer: 'Mật khẩu mới phải khác mật khẩu hiện tại',
	passwordMismatch: 'Mật khẩu xác nhận không khớp',
	passwordChanged: 'Đổi mật khẩu thành công',
	passwordChangeFailed: 'Đổi mật khẩu thất bại',
	confirmDeleteAccount: 'Bạn có chắc là muốn xóa tài khoản?',
	accountDeleted: 'Xóa tài khoản thành công',
	accountDeleteFailed: 'Xóa tài khoản thất bại',
	// Phòng đã lưu
	unsaveSuccess: 'Đã bỏ lưu phòng',
	unsaveFailed: 'Không thể bỏ lưu phòng, vui lòng thử lại',
	// Thông báo
	settingsSaved: 'Đã lưu cài đặt thông báo',
	settingsSaveFailed: 'Không thể lưu cài đặt',
	markAllRead: 'Đã đánh dấu tất cả thông báo là đã đọc',
	prefSavedRoomLabel: 'Khi có người lưu phòng của bạn',
	prefSavedRoomDesc: 'Nhận thông báo khi có người lưu phòng của bạn',
	prefNewReviewLabel: 'Khi có đánh giá mới trên phòng của bạn',
	prefNewReviewDesc: 'Nhận thông báo khi có ai đó đánh giá phòng của bạn',
	prefPriceDropLabel: 'Khi giá phòng giảm',
	prefPriceDropDesc: 'Nhận thông báo khi giá phòng giảm',
} as const;
