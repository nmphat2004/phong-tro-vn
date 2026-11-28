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
 * Tiền phải trả khi nhận phòng — chỉ những khoản **cùng đơn vị đồng**.
 *
 * `waterCost` chỉ cộng được khi chủ phòng khai là phí cố định tháng
 * (`waterChargeType = PER_MONTH`). Nếu là đơn giá `đ/m³` thì phải biết sản
 * lượng mới quy ra tiền, nên không cộng (`BR-MONEY-004`/`005`). Tiền điện luôn
 * là đơn giá `đ/kWh` nên không bao giờ cộng ở đây — dùng `usageCost`.
 *
 * REQ: FR-MONEY-001, BR-MONEY-004, BR-MONEY-005
 */
export function moveInTotal(input: {
  price: MoneyString;
  deposit?: MoneyString;
  waterCost?: MoneyString;
  waterChargeType?: 'PER_M3' | 'PER_MONTH' | null;
}): MoneyString {
  const waterAsMonthlyFee =
    input.waterChargeType === 'PER_MONTH'
      ? [input.waterCost ?? '0.00']
      : [];

  return sumMoney([input.price, input.deposit ?? '0.00', ...waterAsMonthlyFee]);
}

/**
 * Tiền điện/nước thực trả = **đơn giá × sản lượng** (`BR-MONEY-004`).
 *
 * `room.electricityCost` là đơn giá `đ/kWh`; `room.waterCost` có thể là đơn giá
 * `đ/m³` **hoặc** phí cố định theo tháng, nên chỗ gọi phải biết loại nào:
 * - Đơn giá: gọi hàm này với sản lượng tiêu thụ.
 * - Phí cố định: dùng thẳng con số, không nhân.
 *
 * `quantity` là số nguyên (kWh, m³, số người) để tránh sai số dấu phẩy động.
 *
 * REQ: BR-MONEY-004, BR-MONEY-005
 */
export function usageCost(unitPrice: MoneyString, quantity: number): MoneyString {
  return multiplyMoney(unitPrice, quantity);
}
