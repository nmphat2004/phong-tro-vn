/**
 * Nhãn bộ lọc "gần trường" trên `/rooms` (`FR-SEARCH-002`, `ENG-033`) — `WEB-001`.
 */
export const SCHOOL_FILTER_MESSAGES = {
	openLabel: 'Lọc theo trường học',
	pickHint: 'Nhập tên trường hoặc địa chỉ',
	placeholder: 'Ví dụ: Đại học Bách Khoa TP.HCM',
	search: 'Tìm trường',
	resolving: 'Đang định vị…',
	loadingSchools: 'Đang tìm trường quanh đây…',
	withinRadius: 'Gần trường:',
	clear: 'Bỏ lọc trường',
	needQuery: 'Nhập ít nhất 3 ký tự để tìm trường.',
	notFound:
		'Không định vị được địa điểm này. Thử nhập tên trường kèm quận, ví dụ "Đại học Bách Khoa Quận 10".',
	noSchools: 'Không tìm thấy trường nào quanh đây trong dữ liệu OpenStreetMap.',
	source: 'Nguồn dữ liệu',
} as const;
