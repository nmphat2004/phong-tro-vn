/**
 * Kiểu tiền dùng chung (`ENG-008`).
 *
 * Tiền đi qua API là **chuỗi thập phân** (`BR-MONEY-002`); không dùng `number`
 * cho tiền ở biên API, không cộng/trừ bằng số thực.
 */

/** Chuỗi thập phân tiền, ví dụ `"3500000.00"` (tối đa 2 phần lẻ). */
export type MoneyString = string;

/** Bốn cột tiền của phòng, đúng kiểu API trả ra. */
export interface RoomMoney {
  price: MoneyString;
  electricityCost: MoneyString;
  waterCost: MoneyString;
  deposit: MoneyString;
}

/** Mẫu chuỗi tiền hợp lệ theo `NUMERIC(18,2)` đích (`API-004`). */
export const MONEY_DECIMAL_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

/** Kiểm chuỗi tiền có đúng định dạng thập phân tối đa 2 phần lẻ. */
export function isMoneyString(value: unknown): value is MoneyString {
  return typeof value === 'string' && MONEY_DECIMAL_PATTERN.test(value);
}

/**
 * Đổi chuỗi thập phân sang số **chỉ để tính thống kê** (xem
 * `backend/src/common/money-stat.ts`). Không dùng cho tiền ghi CSDL hay trả API.
 *
 * REQ: BR-MONEY-001, BR-MONEY-002
 */
export function moneyToStatNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
