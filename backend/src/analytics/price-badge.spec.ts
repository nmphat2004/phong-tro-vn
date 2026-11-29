import { Prisma } from '@prisma/client';
import {
  MIN_PRICE_SAMPLES,
  PRICE_DISCLAIMER,
  PRICE_LEVEL_LABELS,
  buildPriceBadge,
  classifyPrice,
  hasEnoughSamples,
} from './price-badge';

/**
 * FR-PRICE-004: huy hiệu giá hợp lý.
 *
 * Đây là chỗ duy nhất nói với người dùng "giá này đắt/rẻ" — nói sai thì người
 * bán mất khách hoặc người mua trả quá cao. Hai luật bảo vệ:
 * - `BR-PRICE-009`: nhãn luôn kèm số mẫu, ngày tính, câu miễn trừ.
 * - `BR-PRICE-010`: dưới 5 mẫu thì **không hiện huy hiệu**.
 */
describe('price-badge (FR-PRICE-004)', () => {
  /** Bản ghi ước lượng mẫu. */
  function estimate(overrides: Record<string, unknown> = {}) {
    return {
      level: 'fair',
      sampleSize: 12,
      estimatedPrice: new Prisma.Decimal('3500000.00'),
      minPrice: new Prisma.Decimal('3000000.00'),
      maxPrice: new Prisma.Decimal('4000000.00'),
      computedAt: new Date('2026-12-01T00:00:00.000Z'),
      modelVersion: '2026-11-v1',
      ...overrides,
    };
  }

  describe('hasEnoughSamples', () => {
    // REQ: BR-PRICE-010 (ngưỡng 5 mẫu)
    it('AC-PRICE-001: dưới 5 mẫu là chưa đủ', () => {
      expect(hasEnoughSamples(0)).toBe(false);
      expect(hasEnoughSamples(4)).toBe(false);
      expect(MIN_PRICE_SAMPLES).toBe(5);
    });

    it('đúng 5 mẫu là đủ', () => {
      expect(hasEnoughSamples(5)).toBe(true);
      expect(hasEnoughSamples(100)).toBe(true);
    });
  });

  describe('classifyPrice', () => {
    const bounds = {
      minPrice: new Prisma.Decimal('3000000.00'),
      maxPrice: new Prisma.Decimal('4000000.00'),
    };

    it('AC-PRICE-002: dưới giá sàn vùng là "low"', () => {
      expect(classifyPrice(new Prisma.Decimal('2500000.00'), bounds)).toBe(
        'low',
      );
    });

    it('trong khoảng là "fair"', () => {
      expect(classifyPrice(new Prisma.Decimal('3500000.00'), bounds)).toBe(
        'fair',
      );
    });

    it('đúng bằng giá sàn vẫn là "fair"', () => {
      expect(classifyPrice(new Prisma.Decimal('3000000.00'), bounds)).toBe(
        'fair',
      );
    });

    it('đúng bằng giá trần vẫn là "fair"', () => {
      expect(classifyPrice(new Prisma.Decimal('4000000.00'), bounds)).toBe(
        'fair',
      );
    });

    it('cao hơn trần tới 30% là "high"', () => {
      // trần 4.000.000 × 1.3 = 5.200.000
      expect(classifyPrice(new Prisma.Decimal('5000000.00'), bounds)).toBe(
        'high',
      );
    });

    it('cao hơn 30% là "very_high"', () => {
      expect(classifyPrice(new Prisma.Decimal('6000000.00'), bounds)).toBe(
        'very_high',
      );
    });
  });

  describe('buildPriceBadge', () => {
    it('không có dữ liệu thì không hiện huy hiệu và nói rõ lý do', () => {
      const badge = buildPriceBadge(null);

      expect(badge.level).toBeNull();
      expect(badge.label).toBeNull();
      expect(badge.sampleSize).toBe(0);
      expect(badge.hiddenReason).toContain('Chưa có dữ liệu');
      // Câu miễn trừ vẫn phải có (BR-PRICE-009)
      expect(badge.disclaimer).toBe(PRICE_DISCLAIMER);
    });

    // REQ: BR-PRICE-010 (dưới 5 mẫu thì KHÔNG hiện huy hiệu)
    it('AC-PRICE-003: đủ 5 mẫu thì hiện huy hiệu', () => {
      const badge = buildPriceBadge(estimate({ sampleSize: 5 }));

      expect(badge.level).toBe('fair');
      expect(badge.label).toBe('Hợp lý');
      expect(badge.hiddenReason).toBeNull();
    });

    it('AC-PRICE-004: 4 mẫu thì ẨN huy hiệu dù có level', () => {
      const badge = buildPriceBadge(estimate({ sampleSize: 4 }));

      // Điểm cốt lõi: `level` có trong bản ghi nhưng KHÔNG được hiện
      expect(badge.level).toBeNull();
      expect(badge.label).toBeNull();
      expect(badge.hiddenReason).toContain('4 tin');
      expect(badge.hiddenReason).toContain('5');
    });

    // REQ: BR-PRICE-009 (luôn kèm số mẫu, ngày tính, câu miễn trừ)
    it('AC-PRICE-005: huy hiệu luôn kèm số mẫu, ngày tính và miễn trừ', () => {
      const badge = buildPriceBadge(estimate());

      expect(badge.sampleSize).toBe(12);
      expect(badge.computedAt).toBeInstanceOf(Date);
      expect(badge.modelVersion).toBe('2026-11-v1');
      expect(badge.disclaimer).toBe(
        'Đây là ước lượng tham khảo từ dữ liệu tin đăng, không phải định giá chính thức.',
      );
    });

    it('trả khoảng giá của vùng dạng chuỗi', () => {
      const badge = buildPriceBadge(estimate());

      expect(badge.estimatedPrice).toBe('3500000.00');
      expect(badge.minPrice).toBe('3000000.00');
      expect(badge.maxPrice).toBe('4000000.00');
    });

    it('ẩn huy hiệu nhưng VẪN trả số mẫu và ngày tính', () => {
      const badge = buildPriceBadge(estimate({ sampleSize: 2 }));

      // Người dùng cần biết đã có 2 mẫu, chỉ là chưa đủ để kết luận
      expect(badge.sampleSize).toBe(2);
      expect(badge.computedAt).toBeInstanceOf(Date);
    });

    it('mọi mức giá đều có nhãn tiếng Việt', () => {
      for (const level of ['low', 'fair', 'high', 'very_high']) {
        const badge = buildPriceBadge(estimate({ level }));
        expect(badge.label).toBeTruthy();
      }
    });

    it('mức lạ không làm sập, chỉ không có nhãn', () => {
      const badge = buildPriceBadge(estimate({ level: 'unknown' }));

      expect(badge.level).toBe('unknown');
      expect(badge.label).toBeNull();
    });

    it('nhãn không hứa "đúng" hay xác suất (BR-PRICE-009)', () => {
      for (const label of Object.values(PRICE_LEVEL_LABELS)) {
        expect(label).not.toMatch(/%|xác suất|chắc chắn|đảm bảo/i);
      }
    });
  });
});
