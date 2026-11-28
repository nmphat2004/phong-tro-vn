/**
 * Định dạng ngày giờ hiển thị theo `Asia/Ho_Chi_Minh`, một chỗ duy nhất
 * (WEB-006, ADR-018). Không gọi `toLocaleString` rải rác trong màn.
 */

const TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Giá trị giờ lấy từ màn không bao giờ lộ chuỗi trống gây "Invalid Date". */
function toDate(input: string | Date): Date | null {
	const date = typeof input === 'string' ? new Date(input) : input;
	return Number.isNaN(date.getTime()) ? null : date;
}

/** `12/03/2026` */
export function formatDate(input: string | Date): string {
	const date = toDate(input);
	if (!date) return '';
	return date.toLocaleDateString('vi-VN', { timeZone: TIME_ZONE });
}

/** `12/03/2026 14:30` */
export function formatDateTime(input: string | Date): string {
	const date = toDate(input);
	if (!date) return '';
	return date.toLocaleString('vi-VN', {
		timeZone: TIME_ZONE,
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

/** `14:30` */
export function formatTime(input: string | Date): string {
	const date = toDate(input);
	if (!date) return '';
	return date.toLocaleTimeString('vi-VN', {
		timeZone: TIME_ZONE,
		hour: '2-digit',
		minute: '2-digit',
	});
}

export const formatRelativeTime = (input: string | Date) => {
	const date = toDate(input);
	if (!date) return '';

	const diffMs = Date.now() - date.getTime();
	const minute = 60 * 1000;
	const hour = 60 * minute;
	const day = 24 * hour;

	if (diffMs < minute) return 'Vừa xong';
	if (diffMs < hour) return `${Math.floor(diffMs / minute)} phút trước`;
	if (diffMs < day) return `${Math.floor(diffMs / hour)} giờ trước`;
	if (diffMs < day * 7) return `${Math.floor(diffMs / day)} ngày trước`;

	return formatDate(date);
};
