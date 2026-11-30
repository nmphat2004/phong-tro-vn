/**
 * Nhãn trang chính sách dữ liệu (`BR-DATA-011`, `BR-DATA-002`) — `WEB-001`.
 *
 * Nội dung phải khớp `docs/business-rules.md` và code đang chạy, không phải
 * khớp mong muốn: chính sách hứa điều chưa làm còn tệ hơn không có chính sách.
 */
export const PRIVACY_MESSAGES = {
	pageTitle: 'Chính sách dữ liệu và quyền riêng tư',
	pageDescription:
		'Dữ liệu Phòng trọ VN thu thập, thời gian lưu, và những gì được gửi ra dịch vụ bên ngoài.',
	title: 'Chính sách dữ liệu và quyền riêng tư',
	intro:
		'Trang này nói rõ chúng tôi giữ dữ liệu gì, giữ bao lâu, và dữ liệu nào được gửi ra dịch vụ bên ngoài.',
	aiTitle: 'Dữ liệu gửi ra dịch vụ bên ngoài (AI đọc ảnh)',
	aiBody:
		'Khi bạn dùng tính năng "Soạn tin từ ảnh", ảnh bạn chọn được gửi tới Google Gemini để máy đọc nội dung. Cụ thể:',
	aiPoints: [
		'Ảnh chỉ được gửi khi bạn bấm nút soạn nháp — không tự động gửi.',
		'Máy chỉ soạn BẢN NHÁP: bạn phải tự xem lại và tự bấm lưu. Máy không tự tạo tin, không tự đặt giá, không tự điền địa chỉ.',
		'Giá, tiền cọc và địa chỉ do máy đọc được sẽ bị bỏ, không đưa vào bản nháp.',
		'Ảnh dùng cho việc soạn nháp KHÔNG được lưu lại trên hệ thống của chúng tôi.',
	],
	whatWeStoreTitle: 'Chúng tôi lưu những gì',
	whatWeStore: [
		'Tài khoản: tên, email, ảnh đại diện và vai trò (chủ phòng / người thuê).',
		'Tin đăng: nội dung, ảnh, giá và địa chỉ do bạn tự nhập.',
		'Tin nhắn giữa các bên và đánh giá bạn viết.',
		'Địa chỉ IP khi bạn gửi đánh giá — chỉ dùng để phát hiện đánh giá ảo, không hiển thị công khai.',
	],
	retentionTitle: 'Giữ trong bao lâu',
	retention: [
		'Địa chỉ IP gắn với đánh giá: xoá hoặc ẩn danh sau 90 ngày.',
		'Tin nhắn: giữ tối đa 24 tháng.',
		'Tài khoản bị khoá hoặc tự xoá: giữ 12 tháng để đối chiếu khiếu nại, sau đó ẩn danh. Đánh giá của bạn vẫn còn nhưng hiển thị là "người dùng đã xoá".',
		'Kết quả chấm gian lận: giữ 180 ngày.',
	],
	aggregateTitle: 'Số liệu tổng hợp',
	aggregateBody:
		'Chúng tôi công bố mặt bằng giá điện, nước theo quận. Các con số này là tổng hợp từ nhiều hộ và chỉ hiện khi có ít nhất 30 hộ cùng quận — không có cách nào từ con số đó suy ra một hộ cụ thể.',
	rightsTitle: 'Quyền của bạn',
	rights: [
		'Tự xoá tài khoản trong trang cá nhân.',
		'Tự ẩn hoặc đánh dấu đã cho thuê với tin của mình.',
		'Tắt từng loại thông báo trong trang cá nhân.',
		'Yêu cầu qua email bên dưới nếu bạn cần biết dữ liệu nào đang được lưu về mình.',
	],
	contactTitle: 'Liên hệ',
	contactBody:
		'Mọi câu hỏi về dữ liệu, gửi tới contact@phongtrovn.vn. Chúng tôi trả lời trong thời gian sớm nhất.',
	backHome: 'Về trang chủ',
} as const;
