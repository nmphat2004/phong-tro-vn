/**
 * Nhãn tiếng Việt của header và ngăn kéo menu điện thoại
 * (`WEB-001` bước 1, `SCR-COMMON-02`).
 *
 * Chưa cài `next-intl` (`LC-005` đã hoãn), nên đây là hằng có kiểu, không phải
 * file dịch. Sửa màn nào thì chuyển chuỗi của màn đó vào đây, không thêm chuỗi
 * tiếng Việt mới viết cứng trong component.
 */

export const HEADER_MESSAGES = {
	brandName: 'Phòng trọ VN',
	searchPlaceholder: 'Tìm kiếm phòng trọ...',
	searchTitle: 'Tìm kiếm',
	themeLight: 'Chế độ sáng',
	themeDark: 'Chế độ tối',
	menuTitle: 'Menu',
	clearSearch: 'Xoá từ khoá',
	login: 'Đăng nhập',
	register: 'Đăng ký',
	postFree: 'Đăng tin miễn phí',
	// Menu người dùng
	profileMenuItem: 'Xem và chỉnh sửa hồ sơ',
	profileMenuHint: 'Hồ sơ cá nhân',
	savedMenuItem: 'Xem lại phòng yêu thích',
	savedMenuHint: 'Phòng đã lưu',
	dashboardMenuItem: 'Quản lý phòng cho thuê',
	dashboardMenuHint: 'Bảng điều khiển',
	postMenuItem: 'Tạo tin đăng phòng trọ',
	postMenuHint: 'Đăng tin mới',
	logout: 'Đăng xuất',
	// Ngăn kéo điện thoại
	drawerFindRooms: 'Tìm phòng trọ',
	drawerProfile: 'Trang cá nhân',
	drawerSaved: 'Phòng đã lưu',
	drawerDashboard: 'Dashboard',
	drawerPost: 'Đăng tin mới',
	drawerLogin: 'Đăng nhập',
	drawerRegister: 'Đăng ký tài khoản',
	drawerLogout: 'Đăng xuất',
} as const;
