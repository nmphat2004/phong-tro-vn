/**
 * Nhãn khối hỏi đáp đánh giá (`SCR-ROOM-03`, `FR-REVIEW-011`) — `WEB-001`.
 */
export const REVIEW_QA_MESSAGES = {
	title: 'Hỏi đáp về đánh giá này',
	empty: 'Chưa có câu hỏi nào.',
	ask: 'Đặt câu hỏi',
	askPlaceholder: 'Phòng này cách âm thế nào ạ?',
	send: 'Gửi câu hỏi',
	sending: 'Đang gửi…',
	sent: 'Đã gửi — câu hỏi sẽ hiện sau khi được duyệt',
	sentFailed: 'Không gửi được câu hỏi',
	answer: 'Trả lời',
	answerPlaceholder: 'Cách âm khá tốt, mình ở tầng 3 hầu như không nghe gì.',
	answerSent: 'Đã gửi câu trả lời — sẽ hiện sau khi được duyệt',
	answerFailed: 'Không gửi được câu trả lời',
	// BR-REVIEW-013: phải nói rõ vì sao câu hỏi chưa hiện
	pendingNote:
		'Câu hỏi và câu trả lời được duyệt trước khi hiện công khai, giống như đánh giá.',
	// BR-REVIEW-012
	contactWarning:
		'Không đưa số điện thoại hay giá vào nội dung công khai — hãy trao đổi trong chat.',
	loginToAsk: 'Đăng nhập để đặt câu hỏi',
} as const;
