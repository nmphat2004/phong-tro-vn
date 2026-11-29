/**
 * Nhãn khối uy tín chủ phòng (`SCR-USER-02`, `FR-TRUST-003`) — `WEB-001`.
 *
 * `BR-TRUST-004`: công thức phải **công khai** — nên nhãn ở đây nói rõ từng
 * thành phần, không gộp thành một con số bí ẩn.
 */
export const TRUST_MESSAGES = {
	title: 'Uy tín chủ phòng',
	hint: 'Chấm từ đánh giá đã xác thực, tốc độ trả lời, tin bị ẩn, khiếu nại và phiếu sửa chữa quá hạn.',
	scoreSuffix: '/ 100',
	insufficient:
		'Chưa đủ đánh giá để chấm điểm uy tín. Điểm chỉ hiện khi có ít nhất 3 đánh giá đã xác thực.',
	sampleLabel: 'Số đánh giá đã xác thực',
	computedAt: 'Tính lúc',
	modelVersion: 'Công thức',
	detailsToggle: 'Vì sao có điểm này',
	componentLabel: 'Thành phần',
	componentScore: 'Điểm',
	componentWeight: 'Trọng số',
	loading: 'Đang tải điểm uy tín…',
	loadFailed: 'Chưa tải được điểm uy tín.',
	// Ba mức, cùng ngưỡng đọc với điểm gian lận để người dùng không phải học hai thang
	levelHigh: 'Uy tín cao',
	levelMedium: 'Uy tín trung bình',
	levelLow: 'Cần cải thiện',
} as const;
