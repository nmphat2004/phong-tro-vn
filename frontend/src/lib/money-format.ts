/**
 * Định dạng tiền VND từ chuỗi thập phân API trả về ("3500000.00").
 * Không đi qua `Number()` để tránh sai số; chỉ tách chuỗi rồi nhóm nghìn.
 *
 * REQ: BR-MONEY-002 (`LC-006` / `ADR-018`, việc `WEB-006`)
 */
export function formatMoney(
	value: string | number | null | undefined,
): string {
	if (value === null || value === undefined || value === '') {
		return '0 đ';
	}

	const raw = String(value).trim();
	const negative = raw.startsWith('-');
	const unsigned = negative ? raw.slice(1) : raw;
	const [integerPart = '0', decimalPart = ''] = unsigned.split('.');

	const groupedInteger = integerPart
		.replace(/^0+(?=\d)/, '')
		.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
	const trimmedDecimal = decimalPart.replace(/0+$/, '').slice(0, 2);
	const body =
		trimmedDecimal.length > 0 ?
			`${groupedInteger},${trimmedDecimal}`
		:	groupedInteger;

	return `${negative ? '-' : ''}${body} đ`;
}

/**
 * Kiểm "số tiền lớn hơn 0" mà không đổi sang `number`. Dùng cho điều kiện
 * hiển thị (ẩn dòng "Điện: …" khi tiền điện bằng 0).
 *
 * REQ: BR-MONEY-002 (`ENG-004`)
 */
export function isPositiveMoney(
	value: string | number | null | undefined,
): boolean {
	if (value === null || value === undefined || value === '') return false;
	return /[1-9]/.test(String(value));
}

/**
 * Dạng rút gọn theo triệu cho thẻ giá nhỏ (`"3.500.000.00"` → `"3,5tr"`).
 * Cũng đi bằng chuỗi, không `Number()`: chia 1e6 bằng cách chèn dấu phẩy
 * sáu chữ số từ phải sang.
 *
 * REQ: BR-MONEY-002 (`WEB-006`)
 */
export function formatMoneyInMillions(
	value: string | number | null | undefined,
): string {
	if (value === null || value === undefined || value === '') {
		return '0';
	}

	const raw = String(value).trim();
	const negative = raw.startsWith('-');
	const [integerPart = '0'] = (negative ? raw.slice(1) : raw).split('.');
	const digits = integerPart.replace(/\D/g, '').padStart(7, '0');

	const whole = digits.slice(0, -6).replace(/^0+(?=\d)/, '');
	const fraction = digits.slice(-6).replace(/0+$/, '').slice(0, 2);
	const body =
		fraction.length > 0 ? `${whole},${fraction}` : whole;

	return `${negative ? '-' : ''}${body}`;
}
