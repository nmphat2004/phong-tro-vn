import { Prisma } from '@prisma/client';

/**
 * Huy hiệu giá hợp lý (`FR-PRICE-004`).
 *
 * **Vì sao phải cẩn thận ở đây:** đây là chỗ duy nhất nói với người dùng "giá
 * này đắt/rẻ". Nói sai thì người bán mất khách hoặc người mua trả quá cao —
 * thiệt hại thật, không phải chuyện hiển thị.
 *
 * `BR-PRICE-009`: mọi nhãn **phải** kèm số mẫu, ngày tính, câu miễn trừ. Không
 * hiện xác suất hay cam kết "đúng".
 * `BR-PRICE-010`: dưới **5 mẫu** thì **không hiện huy hiệu** — với 3 tin quanh
 * đó, một cái giá lạc làm cả kết luận sai.
 */

/** Ngưỡng mẫu tối thiểu để được hiện huy hiệu (`BR-PRICE-010`). */
export const MIN_PRICE_SAMPLES = 5;

/** Phiên bản công thức ước lượng, đổi thì điểm cũ còn đối chiếu (`BR-PRICE-009`). */
export const PRICE_MODEL_VERSION = '2026-11-v1';

/** Câu miễn trừ bắt buộc trên mọi nhãn (`BR-PRICE-009`). */
export const PRICE_DISCLAIMER =
  'Đây là ước lượng tham khảo từ dữ liệu tin đăng, không phải định giá chính thức.';

/** Nhãn ngắn để hiện trên huy hiệu, theo mức giá. */
export const PRICE_LEVEL_LABELS: Record<string, string> = {
  low: 'Thấp hơn vùng',
  fair: 'Hợp lý',
  high: 'Cao hơn vùng',
  very_high: 'Cao hơn nhiều',
};

export interface PriceBadge {
  /** `null` = không hiện huy hiệu (thiếu mẫu hoặc thiếu dữ liệu). */
  level: string | null;
  label: string | null;
  /** Số mẫu — LUÔN trả, kể cả khi không hiện huy hiệu (`BR-PRICE-009`). */
  sampleSize: number;
  /** Giá ước lượng trung vị của vùng. */
  estimatedPrice: string | null;
  minPrice: string | null;
  maxPrice: string | null;
  computedAt: Date | null;
  modelVersion: string | null;
  disclaimer: string;
  /** Lý do không hiện huy hiệu, để web hiện thay vì khoảng trắng khó hiểu. */
  hiddenReason: string | null;
}

/**
 * Có đủ mẫu để hiện huy hiệu không (`BR-PRICE-010`).
 *
 * Tách riêng vì đây là luật dễ vi phạm nhất: rất tự nhiên khi viết code là hiện
 * nhãn bất cứ khi nào có `level`, mà quên rằng `level` vẫn tính được từ 2 mẫu.
 */
export function hasEnoughSamples(sampleSize: number): boolean {
  return sampleSize >= MIN_PRICE_SAMPLES;
}

/**
 * Dựng huy hiệu từ bản ghi ước lượng mới nhất.
 *
 * Không có bản ghi, hoặc không đủ mẫu → trả `level: null` và **nói rõ lý do**.
 * Trả khoảng trắng im lặng sẽ khiến người xem tưởng hệ thống không có dữ liệu
 * gì, trong khi thật ra là "có nhưng chưa đủ tin".
 */
export function buildPriceBadge(
  estimate: {
    level: string;
    sampleSize: number;
    estimatedPrice: Prisma.Decimal;
    minPrice: Prisma.Decimal;
    maxPrice: Prisma.Decimal;
    computedAt: Date;
    modelVersion: string;
  } | null,
): PriceBadge {
  const base = {
    sampleSize: estimate?.sampleSize ?? 0,
    disclaimer: PRICE_DISCLAIMER,
  };

  if (!estimate) {
    return {
      ...base,
      level: null,
      label: null,
      estimatedPrice: null,
      minPrice: null,
      maxPrice: null,
      computedAt: null,
      modelVersion: null,
      hiddenReason: 'Chưa có dữ liệu so sánh giá cho khu vực này.',
    };
  }

  const prices = {
    estimatedPrice: estimate.estimatedPrice.toFixed(2),
    minPrice: estimate.minPrice.toFixed(2),
    maxPrice: estimate.maxPrice.toFixed(2),
    computedAt: estimate.computedAt,
    modelVersion: estimate.modelVersion,
  };

  // REQ: BR-PRICE-010 (dưới 5 mẫu thì KHÔNG hiện huy hiệu)
  if (!hasEnoughSamples(estimate.sampleSize)) {
    return {
      ...base,
      ...prices,
      level: null,
      label: null,
      hiddenReason:
        `Mới có ${estimate.sampleSize} tin để so sánh, cần ít nhất ` +
        `${MIN_PRICE_SAMPLES} tin mới kết luận được giá cao hay thấp.`,
    };
  }

  return {
    ...base,
    ...prices,
    level: estimate.level,
    label: PRICE_LEVEL_LABELS[estimate.level] ?? null,
    hiddenReason: null,
  };
}

/**
 * So giá của tin với khoảng ước lượng của vùng, để biết mức.
 *
 * Dùng khi lưu kết quả ước lượng mới: `analytics` trả khoảng, hàm này quy ra
 * nhãn. Công khai ngưỡng để người đọc biết vì sao ra nhãn đó (`BR-PRICE-009`).
 *
 * Ngưỡng: thấp hơn `minPrice` → `low`; trong khoảng → `fair`; cao hơn `maxPrice`
 * tới 30% → `high`; cao hơn nữa → `very_high`.
 */
export function classifyPrice(
  price: Prisma.Decimal,
  estimate: { minPrice: Prisma.Decimal; maxPrice: Prisma.Decimal },
): 'low' | 'fair' | 'high' | 'very_high' {
  if (price.lessThan(estimate.minPrice)) return 'low';
  if (price.lessThanOrEqualTo(estimate.maxPrice)) return 'fair';

  const upperBound = estimate.maxPrice.times(1.3);
  return price.lessThanOrEqualTo(upperBound) ? 'high' : 'very_high';
}
