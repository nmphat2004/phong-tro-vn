import { Prisma, UtilityBenchmarkKind } from '@prisma/client';

/**
 * Chuẩn đơn giá điện nước theo quận (`FR-MONEY-003`).
 *
 * **Bài toán:** mỗi chủ thu điện 3.500–4.500 đ/kWh, nước 25.000–40.000 đ/m³,
 * không ai biết mặt bằng chung — người thuê bị thu cao mà không có căn cứ.
 *
 * `BR-MONEY-011`: chỉ công bố khi **n ≥ 30**. Với 12 hộ, một hộ dùng nhiều điện
 * (nhà có máy lạnh chạy cả ngày) kéo trung vị lệch hẳn, và người thuê sẽ tưởng
 * mình bị thu cao trong khi không phải.
 *
 * `BR-DATA-009`: số liệu phải **ẩn danh**, không truy ngược được hộ nào.
 */

/** Ngưỡng mẫu tối thiểu để công bố (`BR-MONEY-011`). */
export const MIN_BENCHMARK_SAMPLES = 30;

/** Đơn vị hiển thị ngay cạnh số (`BR-MONEY-004`). */
export const BENCHMARK_UNIT_LABELS: Record<UtilityBenchmarkKind, string> = {
  ELECTRICITY: 'đ/kWh',
  WATER: 'đ/m³',
};

export const BENCHMARK_KIND_LABELS: Record<UtilityBenchmarkKind, string> = {
  ELECTRICITY: 'Tiền điện',
  WATER: 'Tiền nước',
};

export interface BenchmarkRow {
  district: string;
  kind: UtilityBenchmarkKind;
  period: string;
  median: Prisma.Decimal;
  p25: Prisma.Decimal;
  p75: Prisma.Decimal;
  sampleSize: number;
  computedAt: Date;
}

/**
 * Kết quả so sánh đơn giá của chủ phòng với mặt bằng quận.
 *
 * `position`:
 * - `BELOW` — chủ thu thấp hơn khoảng phổ biến của quận
 * - `WITHIN` — nằm trong khoảng phổ biến
 * - `ABOVE` — thu cao hơn khoảng phổ biến
 * - `null` — chưa kết luận được (thiếu mẫu hoặc thiếu giá để so)
 */
export type BenchmarkPosition = 'BELOW' | 'WITHIN' | 'ABOVE';

export interface BenchmarkResult {
  /** `false` = không công bố (thiếu mẫu); khi đó **không trả số**. */
  published: boolean;
  district: string;
  kind: UtilityBenchmarkKind;
  kindLabel: string;
  unitLabel: string;
  /** Lý do không công bố, để nơi hiển thị nói rõ thay vì để trống. */
  hiddenReason: string | null;
  period: string | null;
  median: string | null;
  p25: string | null;
  p75: string | null;
  sampleSize: number;
  computedAt: Date | null;
  /** Vị trí của đơn giá đang xét so với khoảng phổ biến. */
  position: BenchmarkPosition | null;
  /** Câu giải thích vì sao có vị trí đó. */
  explanation: string | null;
}

/**
 * Chuẩn hoá tên quận để gom nhóm ổn định.
 *
 * "Quận 1", "quận 1", "Quan 1" phải ra cùng một khoá — nếu không thì mẫu bị
 * chia nhỏ và không bao giờ đủ 30.
 */
export function normalizeDistrict(district: string): string {
  return district
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, '-');
}

/**
 * So đơn giá của một chủ với chuẩn quận.
 *
 * Dùng `p25`–`p75` (khoảng phổ biến) chứ không dùng giá trị tuyệt đối của trung
 * vị: chênh 200 đ so với trung vị là bình thường, không đáng nói.
 */
export function compareToBenchmark(
  price: Prisma.Decimal,
  row: { p25: Prisma.Decimal; p75: Prisma.Decimal },
): BenchmarkPosition {
  if (price.lessThan(row.p25)) return 'BELOW';
  if (price.greaterThan(row.p75)) return 'ABOVE';
  return 'WITHIN';
}

/**
 * Dựng kết quả trả cho người dùng.
 *
 * `price` bỏ trống thì vẫn công bố chuẩn quận, chỉ không có `position` — người
 * thuê cần biết mặt bằng kể cả khi tin chưa khai đơn giá.
 */
export function buildBenchmarkResult(
  row: BenchmarkRow | null,
  district: string,
  kind: UtilityBenchmarkKind,
  price?: Prisma.Decimal | null,
): BenchmarkResult {
  const base = {
    district,
    kind,
    kindLabel: BENCHMARK_KIND_LABELS[kind],
    unitLabel: BENCHMARK_UNIT_LABELS[kind],
  };

  if (!row) {
    return {
      ...base,
      published: false,
      hiddenReason: 'Chưa có đủ dữ liệu để so sánh đơn giá ở quận này.',
      period: null,
      median: null,
      p25: null,
      p75: null,
      sampleSize: 0,
      computedAt: null,
      position: null,
      explanation: null,
    };
  }

  // REQ: BR-MONEY-011 — dưới 30 mẫu thì KHÔNG công bố số
  if (row.sampleSize < MIN_BENCHMARK_SAMPLES) {
    return {
      ...base,
      published: false,
      hiddenReason:
        `Mới có ${row.sampleSize} hộ ở quận này, cần ít nhất ` +
        `${MIN_BENCHMARK_SAMPLES} hộ mới công bố được mặt bằng.`,
      period: row.period,
      median: null,
      p25: null,
      p75: null,
      sampleSize: row.sampleSize,
      computedAt: row.computedAt,
      position: null,
      explanation: null,
    };
  }

  const position = price ? compareToBenchmark(price, row) : null;

  return {
    ...base,
    published: true,
    hiddenReason: null,
    period: row.period,
    median: row.median.toFixed(2),
    p25: row.p25.toFixed(2),
    p75: row.p75.toFixed(2),
    sampleSize: row.sampleSize,
    computedAt: row.computedAt,
    position,
    explanation:
      position === 'ABOVE'
        ? 'Đơn giá này cao hơn khoảng phổ biến của quận.'
        : position === 'BELOW'
          ? 'Đơn giá này thấp hơn khoảng phổ biến của quận.'
          : position === 'WITHIN'
            ? 'Đơn giá này nằm trong khoảng phổ biến của quận.'
            : null,
  };
}

/**
 * Tính trung vị và tứ phân vị từ danh sách đơn giá.
 *
 * Dùng cho job tổng hợp: nhận đơn giá của các tin (đã ẩn danh, không kèm
 * `roomId`) và trả số liệu thống kê. Hàm thuần, test được.
 */
export function summarizePrices(values: Prisma.Decimal[]): {
  median: Prisma.Decimal;
  p25: Prisma.Decimal;
  p75: Prisma.Decimal;
  sampleSize: number;
} | null {
  if (values.length === 0) return null;

  // Không sắp xếp mảng gốc: nơi gọi có thể còn dùng thứ tự của nó
  const sorted = [...values].sort((a, b) => a.comparedTo(b));
  const at = (fraction: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))];

  // Trung vị THẬT: mảng chẵn thì lấy trung bình hai phần tử giữa. Dùng index
  // đơn thuần sẽ lệch hẳn khi số mẫu chẵn, và đây là con số người dùng đọc để
  // biết mình có bị thu cao không.
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? sorted[middle - 1].plus(sorted[middle]).div(2)
      : sorted[middle];

  return {
    median,
    p25: at(0.25),
    p75: at(0.75),
    sampleSize: sorted.length,
  };
}
