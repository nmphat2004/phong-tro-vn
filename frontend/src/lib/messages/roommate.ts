/**
 * Nhãn tính năng ghép ở ghép (`SCR-REC-03`, `FR-REC-007`) — `WEB-001`.
 */
export const ROOMMATE_MESSAGES = {
	title: 'Tìm người ở ghép',
	subtitle:
		'Hồ sơ của bạn chỉ dùng để ghép. Chỉ khi cả hai cùng quan tâm thì mới thấy nhau.',
	profileTitle: 'Hồ sơ ở ghép của bạn',
	gender: 'Giới tính',
	genderMale: 'Nam',
	genderFemale: 'Nữ',
	genderOther: 'Khác',
	schedule: 'Nhịp sinh hoạt',
	earlyBird: 'Dậy sớm',
	nightOwl: 'Thức khuya',
	flexible: 'Dễ tính',
	hasPets: 'Có thú nuôi',
	smokes: 'Có hút thuốc',
	budgetMin: 'Ngân sách từ',
	budgetMax: 'đến',
	districts: 'Quận muốn ở',
	visible: 'Cho người khác thấy hồ sơ',
	save: 'Lưu hồ sơ',
	saved: 'Đã lưu hồ sơ',
	saveFailed: 'Không lưu được hồ sơ',
	// BR-REC-001: nói rõ cơ chế để người dùng hiểu vì sao chưa thấy ai
	privacyNote:
		'Giới tính, giờ giấc, thú nuôi và hút thuốc là thông tin riêng — không hiện cho người khác. Họ chỉ biết vì sao hai bạn được gợi ý.',
	suggestionsTitle: 'Người phù hợp với bạn',
	suggestionsEmpty: 'Chưa có gợi ý phù hợp.',
	noProfileYet: 'Bạn chưa có hồ sơ. Điền bên trên để bắt đầu.',
	matchScore: 'độ phù hợp',
	interest: 'Quan tâm',
	interested: 'Đã quan tâm',
	interestSent: 'Đã bày tỏ quan tâm',
	interestFailed: 'Không gửi được',
	// BR-REC-001: chỉ khi cả hai quan tâm mới mở
	matched: 'Cả hai đã quan tâm — các bạn có thể nhắn tin cho nhau.',
	waitingOther: 'Đã bày tỏ. Chờ người kia phản hồi.',
	sharedBudget: 'Ngân sách chung',
	sharedDistricts: 'Cùng khu vực',
	// BR-REC-002: chặn người dùng
	block: 'Chặn',
	blockConfirm:
		'Chặn người này? Hai bạn sẽ không thấy nhau trong gợi ý ở ghép nữa, cả hai chiều.',
	blocked: 'Đã chặn',
	blockFailed: 'Không chặn được',
	unblock: 'Bỏ chặn',
	unblocked: 'Đã bỏ chặn',
	blocksTitle: 'Người đã chặn',
	blocksEmpty: 'Bạn chưa chặn ai.',
	// Lọc giới tính: lựa chọn an toàn của người dùng, không phải mặc định
	sameGenderOnly: 'Chỉ gợi ý người cùng giới với tôi',
	/**
	 * `ENG-036`: hiện thêm chú thích khi người dùng chọn giới tính "Khác".
	 *
	 * Nói rõ là bộ lọc **không áp dụng** thay vì im lặng bỏ qua — người dùng bật ô
	 * tích mà không thấy gì thay đổi sẽ tưởng tính năng hỏng.
	 */
	sameGenderOnlyIgnoredOther:
		'Chọn "Khác" nên bộ lọc này không áp dụng — vẫn gợi ý mọi giới.',
	sameGenderHint:
		'Bật nếu bạn chỉ muốn ở ghép với người cùng giới. Mặc định hiện mọi giới.',
	// `ENG-036`: mở chat sau khi ghép
	chat: 'Nhắn tin',
	openingChat: 'Đang mở…',
	chatFailed: 'Không mở được cuộc trò chuyện',
} as const;
