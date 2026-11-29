export const COMMON_MESSAGES = {
  loadingLabel: 'Đang tải nội dung...',
  errorTitle: 'Đã có lỗi xảy ra',
  errorDescription:
    'Hệ thống gặp sự cố khi tải trang này. Bạn có thể thử tải lại hoặc quay về trang chủ.',
  retryButton: 'Thử lại',
  backHomeButton: 'Về trang chủ',
  notFoundCode: '404',
  notFoundTitle: 'Không tìm thấy trang',
  notFoundDescription:
    'Đường dẫn bạn truy cập không tồn tại hoặc nội dung đã bị gỡ bỏ.',
  // Trang 403 (`SCR-COMMON-05`) — có tài khoản nhưng không đủ quyền
  forbiddenCode: '403',
  forbiddenTitle: 'Bạn không có quyền xem trang này',
  forbiddenDescription:
    'Tài khoản của bạn chưa được cấp quyền cho khu vực này. Nếu bạn cho rằng đây là nhầm lẫn, hãy liên hệ quản trị viên.',
  forbiddenBackHome: 'Về trang chủ',
  forbiddenLogin: 'Đăng nhập bằng tài khoản khác',
} as const;

