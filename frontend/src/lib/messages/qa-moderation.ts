/**
 * Nhãn màn duyệt hỏi đáp đánh giá (`BR-ADMIN-007`, `SCR-ADMIN-07`) — `WEB-001`.
 */
export const QA_MODERATION_MESSAGES = {
	title: 'Duyệt hỏi đáp đánh giá',
	hint: 'Câu hỏi/đáp chỉ hiện công khai sau khi bạn duyệt. Cùng tiêu chuẩn với đánh giá.',
	filterPending: 'Chờ duyệt',
	filterApproved: 'Đã duyệt',
	filterRejected: 'Đã từ chối',
	kindQuestion: 'Câu hỏi',
	kindAnswer: 'Trả lời',
	onReview: 'Dưới đánh giá',
	onQuestion: 'Trả lời cho câu hỏi',
	empty: 'Không có nội dung nào ở trạng thái này.',
	loadingFailed: 'Không tải được hàng duyệt hỏi đáp.',
	approve: 'Duyệt',
	reject: 'Từ chối',
	approveSuccess: 'Đã duyệt',
	rejectSuccess: 'Đã từ chối',
	actionFailed: 'Không cập nhật được',
	noReviewComment: 'Đánh giá không có nhận xét',
	districtPlaceholder: 'Lọc theo quận, vd: Quận 1',
	// `ENG-037`: lọc theo khoảng ngày để xử lý theo lô
	fromPlaceholder: 'Từ ngày',
	toPlaceholder: 'Đến ngày',
	// `ENG-037`: duyệt hàng loạt trong phạm vi đang lọc
	approveAll: 'Duyệt tất cả đang hiện',
	approveAllConfirm:
		'Duyệt tất cả nội dung đang chờ trong phạm vi bộ lọc hiện tại? Việc này không hoàn tác được.',
	approveAllSuccess: 'Đã duyệt {questions} câu hỏi và {answers} câu trả lời',
} as const;
