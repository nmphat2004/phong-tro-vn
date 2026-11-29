/**
 * Tách tên quận từ địa chỉ tin (`FR-MONEY-003`).
 *
 * **Vì sao ở backend, không ở web:** đây là phân tích dữ liệu nghiệp vụ (địa chỉ
 * tự do → quận chuẩn hoá), và web bị cấm làm nghiệp vụ. Tách ở đây thì cả web
 * lẫn job tổng hợp dùng **cùng một logic** — nếu web tự tách, hai nơi sẽ ra hai
 * quận khác nhau cho cùng một tin.
 *
 * Địa chỉ Việt Nam thường: "52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM". Không đoán
 * được thì trả `null` — **không** đoán bừa, vì gán sai quận sẽ so sai mặt bằng.
 */

/** Các dạng tên đơn vị cấp quận ở Việt Nam.
 *
 * Cho phép chữ số trong tên vì "Quận 1", "Quận 12" là tên thật. Dừng ở dấu phẩy
 * để không nuốt phần sau địa chỉ.
 */
const DISTRICT_PATTERN =
  /(?:^|,\s*)((?:quận|huyện|thị xã|thành phố|tp\.?)\s+[^,]+)/iu;

/**
 * Trả tên quận/huyện tìm được trong địa chỉ, hoặc `null`.
 *
 * Kết quả giữ nguyên dạng người viết ("Quận 1") để hiển thị; việc chuẩn hoá để
 * gom nhóm do `normalizeDistrict()` trong `utility-benchmark.ts` lo.
 */
export function extractDistrict(address: string | null): string | null {
  if (!address) return null;

  const match = DISTRICT_PATTERN.exec(address);
  if (!match) return null;

  const district = match[1].trim().replace(/\s+/g, ' ');
  // "TP.HCM" / "Thành phố Hồ Chí Minh" ở cuối địa chỉ là cấp THÀNH PHỐ, không
  // phải cấp quận — không dùng làm đơn vị so sánh mặt bằng
  if (
    /^(tp\.?|thành phố)\s*(hồ chí minh|hcm|hà nội|đà nẵng|hải phòng|cần thơ)$/iu.test(
      district,
    )
  ) {
    return null;
  }

  return district;
}
