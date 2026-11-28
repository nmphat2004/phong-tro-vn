/**
 * Phép tính tiền trên **số nguyên đồng** (`bigint`), không dùng `number`.
 *
 * `BR-MONEY-001`/`BR-MONEY-002`: tiền đi qua API là chuỗi thập phân; `number`
 * không biểu diễn chính xác số tiền lớn và cộng dồn nhiều lần sẽ lệch. Module
 * này đổi chuỗi → `bigint` đồng, tính, rồi đổi lại chuỗi `"1234.00"`.
 *
 * `BR-MONEY-005`: chỉ cộng/trừ được khi cùng đơn vị — hàm ở đây cố ý **không**
 * biết đơn vị, nên chỗ gọi phải tự bảo đảm (`/tháng` với `/tháng`, không cộng
 * `/tháng` với `/kWh`).
 *
 * `BR-MONEY-006`: làm tròn nửa lên (HALF_UP) về đồng, vì tiền Việt không dùng
 * phần lẻ trong chứng từ.
 */

/** Chuỗi thập phân tiền, ví dụ `"3500000.00"`. */
export type MoneyString = string;

const DECIMAL_PATTERN = /^-?\d{1,16}(\.\d{1,2})?$/;

/** Kiểm chuỗi tiền đúng định dạng (tối đa 2 phần lẻ). */
export function isMoneyString(value: unknown): value is MoneyString {
  return typeof value === 'string' && DECIMAL_PATTERN.test(value);
}

/**
 * Đổi chuỗi tiền sang số nguyên đồng, làm tròn nửa lên.
 *
 * Ném `RangeError` nếu chuỗi sai định dạng — tiền hỏng phải lộ ra, không được
 * lặng lẽ thành 0.
 */
export function toDong(value: MoneyString): bigint {
  if (!isMoneyString(value)) {
    throw new RangeError(`Chuỗi tiền không hợp lệ: ${JSON.stringify(value)}`);
  }

  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [whole, fraction = ''] = unsigned.split('.');

  // Nhân 10 rồi so chữ số hàng trăm: "0.005" → 5 → làm tròn lên
  const tenths = Number(fraction.padEnd(2, '0'));
  const rounded = BigInt(whole) + (tenths >= 50 ? 1n : 0n);

  return negative ? -rounded : rounded;
}

/** Đổi số nguyên đồng về chuỗi `"<đồng>.00"` để trả ra API. */
export function fromDong(value: bigint): MoneyString {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  return `${negative ? '-' : ''}${abs.toString()}.00`;
}

/** Cộng nhiều khoản tiền cùng đơn vị. Danh sách rỗng trả `"0.00"`. */
export function sumMoney(values: MoneyString[]): MoneyString {
  const total = values.reduce((acc, value) => acc + toDong(value), 0n);
  return fromDong(total);
}

/** Trừ `b` khỏi `a` (cùng đơn vị). */
export function subtractMoney(a: MoneyString, b: MoneyString): MoneyString {
  return fromDong(toDong(a) - toDong(b));
}

/** Nhân tiền với một số nguyên (số tháng, số người…). */
export function multiplyMoney(value: MoneyString, times: number): MoneyString {
  if (!Number.isInteger(times)) {
    throw new RangeError(`Số lần phải là số nguyên: ${times}`);
  }
  return fromDong(toDong(value) * BigInt(times));
}

/** So sánh hai khoản tiền cùng đơn vị: -1 nếu a < b, 0 nếu bằng, 1 nếu a > b. */
export function compareMoney(a: MoneyString, b: MoneyString): -1 | 0 | 1 {
  const left = toDong(a);
  const right = toDong(b);
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

/**
 * Tổng chi phí thuê tháng đầu: tiền thuê + điện + nước + cọc (`FR-MONEY-001`).
 *
 * **Chỉ dùng khi điện/nước tính theo tháng.** Đơn giá `/kWh` và `/m³` phải
 * nhân với sản lượng trước rồi mới cộng (`BR-MONEY-005`).
 */
export function firstMonthTotal(input: {
  price: MoneyString;
  electricityCost?: MoneyString;
  waterCost?: MoneyString;
  deposit?: MoneyString;
}): MoneyString {
  return sumMoney([
    input.price,
    input.electricityCost ?? '0.00',
    input.waterCost ?? '0.00',
    input.deposit ?? '0.00',
  ]);
}
