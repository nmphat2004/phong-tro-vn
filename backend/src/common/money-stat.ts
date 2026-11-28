/**
 * Quy đổi giá trị tiền từ Prisma `Decimal` (chuỗi khi serialize) sang số **chỉ
 * để tính toán thống kê / ước lượng** — trung bình, phương sai, cosine
 * similarity, so lệch phần trăm.
 *
 * Không dùng cho số tiền sẽ ghi xuống CSDL hay trả ra API: ở đó phải giữ
 * chuỗi thập phân (`BR-MONEY-001`, `BR-MONEY-002`). Việc ép số ở tầng phân
 * tích giữ nguyên từ trước `ENG-004` và là chủ ý: hồi quy OLS và chuẩn hoá
 * vector cần số thực.
 *
 * REQ: BR-PRICE-007 (ước lượng chỉ để gợi ý, không ghi đè giá), BR-MONEY-005
 */
export function moneyToStatNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  // Prisma `Decimal` serialize ra chuỗi; số thật và chuỗi là hai kiểu duy nhất
  // được nhận, còn lại (object, boolean…) coi như 0 để không sinh `NaN`.
  if (typeof value !== 'string') return 0;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Như `moneyToStatNumber` nhưng loại bỏ giá trị 0/không hợp lệ khỏi mảng. */
export function moneyListToStatNumbers(values: unknown[]): number[] {
  return values
    .map((value) => moneyToStatNumber(value))
    .filter((value) => value > 0);
}
