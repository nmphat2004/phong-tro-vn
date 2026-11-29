import { Prisma } from '@prisma/client';
import {
  BENCHMARK_KIND_LABELS,
  BENCHMARK_UNIT_LABELS,
  MIN_BENCHMARK_SAMPLES,
  buildBenchmarkResult,
  compareToBenchmark,
  normalizeDistrict,
  summarizePrices,
} from './utility-benchmark';

/**
 * FR-MONEY-003: chuẩn điện nước theo quận.
 *
 * Bài toán: mỗi chủ thu điện 3.500–4.500 đ/kWh, nước 25.000–40.000 đ/m³, không
 * ai biết mặt bằng chung — người thuê bị thu cao mà không có căn cứ.
 *
 * Hai luật bảo vệ:
 * - `BR-MONEY-011`: chỉ công bố khi **n ≥ 30**. Với 12 hộ, một hộ có máy lạnh
 *   chạy cả ngày kéo trung vị lệch hẳn và người thuê tưởng bị thu cao oan.
 * - `BR-DATA-009`: ẩn danh, không truy ngược được hộ nào.
 */
describe('utility-benchmark (FR-MONEY-003)', () => {
  function row(overrides: Record<string, unknown> = {}) {
    return {
      district: 'quan-1',
      kind: 'ELECTRICITY' as const,
      period: '2026-11',
      median: new Prisma.Decimal('3800.00'),
      p25: new Prisma.Decimal('3500.00'),
      p75: new Prisma.Decimal('4200.00'),
      sampleSize: 126,
      computedAt: new Date('2026-12-01'),
      ...overrides,
    };
  }

  describe('ngưỡng công bố', () => {
    it('AC-UTIL-001: ngưỡng là 30 hộ', () => {
      expect(MIN_BENCHMARK_SAMPLES).toBe(30);
    });

    // REQ: BR-MONEY-011 (dưới 30 hộ thì KHÔNG công bố số)
    it('AC-UTIL-002: 29 hộ thì KHÔNG công bố, và không trả số nào', () => {
      const result = buildBenchmarkResult(
        row({ sampleSize: 29 }),
        'quan-1',
        'ELECTRICITY',
      );

      expect(result.published).toBe(false);
      // Điểm cốt lõi: không được lộ median/p25/p75
      expect(result.median).toBeNull();
      expect(result.p25).toBeNull();
      expect(result.p75).toBeNull();
      expect(result.hiddenReason).toContain('29');
      expect(result.hiddenReason).toContain('30');
    });

    it('AC-UTIL-003: đúng 30 hộ thì công bố', () => {
      const result = buildBenchmarkResult(
        row({ sampleSize: 30 }),
        'quan-1',
        'ELECTRICITY',
      );

      expect(result.published).toBe(true);
      expect(result.median).toBe('3800.00');
      expect(result.sampleSize).toBe(30);
    });

    it('chưa có bản ghi thì không công bố và nói rõ lý do', () => {
      const result = buildBenchmarkResult(null, 'quan-1', 'ELECTRICITY');

      expect(result.published).toBe(false);
      expect(result.median).toBeNull();
      expect(result.hiddenReason).toContain('Chưa có đủ dữ liệu');
    });
  });

  describe('normalizeDistrict', () => {
    // Mẫu bị chia nhỏ thì không bao giờ đủ 30
    it('AC-UTIL-004: "Quận 1", "quận 1", "Quan 1" ra cùng một khoá', () => {
      const a = normalizeDistrict('Quận 1');
      const b = normalizeDistrict('quận 1');
      const c = normalizeDistrict('Quan 1');
      const d = normalizeDistrict('  QUẬN 1  ');

      expect(a).toBe(b);
      expect(b).toBe(c);
      expect(c).toBe(d);
    });

    it('quận khác nhau ra khoá khác', () => {
      expect(normalizeDistrict('Quận 1')).not.toBe(
        normalizeDistrict('Quận 12'),
      );
    });

    it('xử lý được chữ đ', () => {
      expect(normalizeDistrict('Quận Gò Vấp')).toBe('quan-go-vap');
    });
  });

  describe('compareToBenchmark', () => {
    const bounds = {
      p25: new Prisma.Decimal('3500.00'),
      p75: new Prisma.Decimal('4200.00'),
    };

    it('AC-UTIL-005: dưới p25 là BELOW', () => {
      expect(compareToBenchmark(new Prisma.Decimal('3000.00'), bounds)).toBe(
        'BELOW',
      );
    });

    it('trong khoảng p25–p75 là WITHIN', () => {
      expect(compareToBenchmark(new Prisma.Decimal('3800.00'), bounds)).toBe(
        'WITHIN',
      );
    });

    it('trên p75 là ABOVE', () => {
      expect(compareToBenchmark(new Prisma.Decimal('4500.00'), bounds)).toBe(
        'ABOVE',
      );
    });

    // Chênh 200đ so với biên là bình thường, không đáng nói
    it('đúng bằng biên thì vẫn tính là WITHIN', () => {
      expect(compareToBenchmark(new Prisma.Decimal('3500.00'), bounds)).toBe(
        'WITHIN',
      );
      expect(compareToBenchmark(new Prisma.Decimal('4200.00'), bounds)).toBe(
        'WITHIN',
      );
    });
  });

  describe('buildBenchmarkResult với giá cần so', () => {
    it('chủ thu cao hơn mặt bằng: nói rõ, có căn cứ', () => {
      const result = buildBenchmarkResult(
        row(),
        'quan-1',
        'ELECTRICITY',
        new Prisma.Decimal('4500.00'),
      );

      expect(result.position).toBe('ABOVE');
      expect(result.explanation).toContain('cao hơn');
      // Có số mẫu và kỳ để người đọc tự đánh giá
      expect(result.sampleSize).toBe(126);
      expect(result.period).toBe('2026-11');
    });

    it('chủ thu trong khoảng phổ biến', () => {
      const result = buildBenchmarkResult(
        row(),
        'quan-1',
        'ELECTRICITY',
        new Prisma.Decimal('3900.00'),
      );

      expect(result.position).toBe('WITHIN');
    });

    // Tin chưa khai đơn giá vẫn cho xem mặt bằng quận
    it('không có giá thì vẫn công bố chuẩn, chỉ không có position', () => {
      const result = buildBenchmarkResult(row(), 'quan-1', 'WATER', null);

      expect(result.published).toBe(true);
      expect(result.median).toBe('3800.00');
      expect(result.position).toBeNull();
      expect(result.explanation).toBeNull();
    });

    it('dưới ngưỡng mẫu thì KHÔNG trả position dù có giá', () => {
      const result = buildBenchmarkResult(
        row({ sampleSize: 10 }),
        'quan-1',
        'ELECTRICITY',
        new Prisma.Decimal('4500.00'),
      );

      expect(result.position).toBeNull();
    });
  });

  describe('nhãn', () => {
    // REQ: BR-MONEY-004 (đơn vị hiện ngay cạnh số)
    it('mỗi loại có nhãn và đơn vị riêng', () => {
      expect(BENCHMARK_UNIT_LABELS.ELECTRICITY).toBe('đ/kWh');
      expect(BENCHMARK_UNIT_LABELS.WATER).toBe('đ/m³');
      expect(BENCHMARK_KIND_LABELS.ELECTRICITY).toBe('Tiền điện');
      expect(BENCHMARK_KIND_LABELS.WATER).toBe('Tiền nước');
    });
  });

  describe('summarizePrices', () => {
    it('AC-UTIL-006: tính trung vị và tứ phân vị', () => {
      const values = [
        '3000',
        '3200',
        '3500',
        '3800',
        '4000',
        '4200',
        '4500',
        '4800',
      ].map((value) => new Prisma.Decimal(value));

      const summary = summarizePrices(values);

      expect(summary).not.toBeNull();
      expect(summary!.sampleSize).toBe(8);
      // Trung vị THẬT của 8 phần tử = (3800 + 4000) / 2 = 3900.
      // Dùng index đơn thuần sẽ ra 4000 — lệch hẳn khi số mẫu chẵn.
      expect(Number(summary!.median)).toBe(3900);
      // p25 = index floor(8×0.25) = 2 → 3500; p75 = index floor(8×0.75) = 6 → 4500
      expect(Number(summary!.p25)).toBe(3500);
      expect(Number(summary!.p75)).toBe(4500);
    });

    it('số phần tử lẻ thì trung vị là phần tử giữa', () => {
      const values = ['3000', '3500', '4000', '4500', '5000'].map(
        (value) => new Prisma.Decimal(value),
      );

      expect(Number(summarizePrices(values)!.median)).toBe(4000);
    });

    it('danh sách rỗng thì trả null, không chia cho 0', () => {
      expect(summarizePrices([])).toBeNull();
    });

    it('một phần tử thì mọi chỉ số bằng nó', () => {
      const summary = summarizePrices([new Prisma.Decimal('4000')]);

      expect(summary!.median.toFixed(0)).toBe('4000');
      expect(summary!.p25.toFixed(0)).toBe('4000');
      expect(summary!.p75.toFixed(0)).toBe('4000');
    });

    it('không làm thay đổi mảng đầu vào', () => {
      const values = [new Prisma.Decimal('4000'), new Prisma.Decimal('3000')];
      const first = values[0].toFixed(0);

      summarizePrices(values);

      expect(values[0].toFixed(0)).toBe(first);
    });
  });
});
