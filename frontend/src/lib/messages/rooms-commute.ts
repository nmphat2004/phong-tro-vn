/**
 * Nhãn bộ lọc "thời gian đi làm" trên `/rooms` (`FR-SEARCH-001`) — `WEB-001`.
 */
export const ROOMS_COMMUTE_MESSAGES = {
	openLabel: 'Lọc theo thời gian đi làm',
	pickHint: 'Nhập nơi làm của bạn',
	linkLabel: 'Địa chỉ hoặc link Google Maps nơi làm',
	linkPlaceholder: 'Dán link Google Maps hoặc nhập địa chỉ nơi làm',
	maxLabel: 'Đi trong vòng',
	minutes: 'phút',
	apply: 'Áp dụng',
	resolving: 'Đang định vị…',
	clear: 'Bỏ lọc đi làm',
	withinMinutes: 'Đi làm trong',
	needLink: 'Hãy dán link hoặc nhập địa chỉ nơi làm.',
	notFound:
		'Không định vị được nơi này. Thử dán link Google Maps của địa điểm thay vì gõ tên đường.',
	/** `BR-SEARCH-001`: số phút là ước lượng, không phải giờ thực tế. */
	estimateNote: 'Số phút là ước lượng theo đường chim bay.',
} as const;
