import { Prisma } from '@prisma/client';
import {
  COST_KIND_LABELS,
  COST_UNIT_LABELS,
  USAGE_ASSUMPTIONS,
  amountAtLevel,
  breakdownExplanation,
  buildCostBreakdown,
} from './rooms.cost';

/**
 * FR-MONEY-001: tổng chi phí mỗi tháng.
 *
 * Ba luật cốt lõi:
 * - `BR-MONEY-007`: tổng là **khoảng**, không một con số giả chính xác — vì
 *   tiền điện/nước phụ thuộc mức dùng chưa biết.
 * - `BR-MONEY-008`: khoản trả **một lần** không cộng vào tổng tháng.
 * - `BR-MONEY-005`: **chỉ cộng cùng đơn vị** — đ/kWh phải nhân sản lượng trước,
 *   đây chính là lỗi mà khối "tổng chi phí" cũ mắc phải.
 */
describe('rooms.cost (FR-MONEY-001)', () => {
  const rent = {
    kind: 'RENT' as const,
    amount: new Prisma.Decimal('3500000.00'),
    unit: 'PER_MONTH' as const,
  };
  const electricity = {
    kind: 'ELECTRICITY' as const,
    amount: new Prisma.Decimal('3500.00'),
    unit: 'PER_KWH' as const,
  };
  const water = {
    kind: 'WATER' as const,
    amount: new Prisma.Decimal('25000.00'),
    unit: 'PER_M3' as const,
  };

  describe('nhãn', () => {
    it('mọi loại khoản đều có nhãn tiếng Việt', () => {
      expect(COST_KIND_LABELS.RENT).toBe('Tiền thuê');
      expect(COST_KIND_LABELS.ELECTRICITY).toBe('Tiền điện');
      expect(COST_KIND_LABELS.PARKING).toBe('Gửi xe');
    });

    // REQ: BR-MONEY-004 (nhãn đơn vị hiện ngay cạnh số)
    it('mọi đơn vị đều có nhãn hiển thị', () => {
      expect(COST_UNIT_LABELS.PER_MONTH).toBe('/tháng');
      expect(COST_UNIT_LABELS.PER_KWH).toBe('/kWh');
      expect(COST_UNIT_LABELS.PER_M3).toBe('/m³');
      expect(COST_UNIT_LABELS.ONE_TIME).toBe('một lần');
    });
  });

  describe('amountAtLevel', () => {
    // REQ: BR-MONEY-005 (đ/kWh phải nhân sản lượng, không cộng thẳng)
    it('AC-COST-001: đ/kWh nhân với kWh theo số người', () => {
      // 1 người, mức vừa = 50 kWh → 3.500 × 50 = 175.000
      expect(amountAtLevel(electricity, 'medium', 1).toFixed(0)).toBe('175000');
      // 2 người → 100 kWh → 350.000
      expect(amountAtLevel(electricity, 'medium', 2).toFixed(0)).toBe('350000');
    });

    it('đ/m³ nhân với m³ theo số người', () => {
      // 1 người, vừa = 3 m³ → 25.000 × 3 = 75.000
      expect(amountAtLevel(water, 'medium', 1).toFixed(0)).toBe('75000');
    });

    it('mức dùng cao ra tiền nhiều hơn mức thấp', () => {
      const low = Number(amountAtLevel(electricity, 'low', 2));
      const medium = Number(amountAtLevel(electricity, 'medium', 2));
      const high = Number(amountAtLevel(electricity, 'high', 2));

      expect(low).toBeLessThan(medium);
      expect(medium).toBeLessThan(high);
    });

    it('khoản theo tháng không đổi theo mức dùng', () => {
      expect(amountAtLevel(rent, 'low', 3).toFixed(0)).toBe('3500000');
      expect(amountAtLevel(rent, 'high', 3).toFixed(0)).toBe('3500000');
    });

    it('khoản theo người nhân với số người', () => {
      const perPerson = {
        kind: 'MANAGEMENT' as const,
        amount: new Prisma.Decimal('50000.00'),
        unit: 'PER_PERSON' as const,
      };

      expect(amountAtLevel(perPerson, 'medium', 3).toFixed(0)).toBe('150000');
    });
  });

  describe('buildCostBreakdown', () => {
    // REQ: BR-MONEY-007 (tổng là khoảng, không một con số)
    it('AC-COST-002: tổng là ba mức, không một con số duy nhất', () => {
      const result = buildCostBreakdown([rent, electricity, water], 1);

      expect(result.total.low).not.toBe(result.total.high);
      expect(Number(result.total.low)).toBeLessThan(Number(result.total.high));
    });

    it('tổng mức vừa = thuê + điện + nước đúng phép cộng', () => {
      const result = buildCostBreakdown([rent, electricity, water], 1);

      // 3.500.000 + (50 kWh × 3.500 = 175.000) + (3 m³ × 25.000 = 75.000)
      expect(Number(result.total.medium)).toBe(3750000);
    });

    it('tổng mức thấp nhỏ hơn mức vừa, mức vừa nhỏ hơn mức cao', () => {
      const result = buildCostBreakdown([rent, electricity, water], 2);

      expect(Number(result.total.low)).toBeLessThan(
        Number(result.total.medium),
      );
      expect(Number(result.total.medium)).toBeLessThan(
        Number(result.total.high),
      );
    });

    // REQ: BR-MONEY-008 (khoản một lần KHÔNG vào tổng tháng)
    it('AC-COST-003: phí một lần tách riêng, không cộng vào tổng tháng', () => {
      const oneTime = {
        kind: 'OTHER' as const,
        amount: new Prisma.Decimal('500000.00'),
        unit: 'ONE_TIME' as const,
      };

      const withOneTime = buildCostBreakdown([rent, oneTime], 1);
      const withoutOneTime = buildCostBreakdown([rent], 1);

      // Tổng tháng giống hệt nhau
      expect(withOneTime.total.medium).toBe(withoutOneTime.total.medium);
      // Nhưng phí một lần được báo riêng
      expect(withOneTime.oneTimeTotal).toBe('500000.00');
      expect(withoutOneTime.oneTimeTotal).toBe('0.00');
    });

    it('phí một lần không có perLevel', () => {
      const result = buildCostBreakdown(
        [
          {
            kind: 'OTHER',
            amount: new Prisma.Decimal('200000.00'),
            unit: 'ONE_TIME',
          },
        ],
        1,
      );

      expect(result.lines[0].oneTime).toBe(true);
      expect(result.lines[0].perLevel).toBeNull();
    });

    it('fixedTotal chỉ gồm khoản không phụ thuộc mức dùng', () => {
      const result = buildCostBreakdown(
        [
          rent,
          {
            kind: 'PARKING',
            amount: new Prisma.Decimal('100000.00'),
            unit: 'PER_MONTH',
          },
          electricity,
        ],
        1,
      );

      // thuê 3.500.000 + gửi xe 100.000, KHÔNG có điện
      expect(Number(result.fixedTotal)).toBe(3600000);
    });

    it('không có khoản nào thì tổng bằng 0, không sập', () => {
      const result = buildCostBreakdown([], 1);

      expect(result.total.medium).toBe('0.00');
      expect(result.lines).toHaveLength(0);
    });

    it('số người dưới 1 được nâng lên 1, không chia cho 0', () => {
      const result = buildCostBreakdown([rent], 0);

      expect(result.assumptions.occupants).toBe(1);
    });

    it('trả giả định đã dùng để người đọc tự đánh giá', () => {
      const result = buildCostBreakdown([rent], 2);

      expect(result.assumptions.occupants).toBe(2);
      expect(result.assumptions.electricityPerPerson).toEqual(
        USAGE_ASSUMPTIONS.electricityPerPerson,
      );
    });

    it('mỗi khoản có nhãn loại và nhãn đơn vị', () => {
      const result = buildCostBreakdown([rent, electricity], 1);

      expect(result.lines[0].label).toBe('Tiền thuê');
      expect(result.lines[0].unitLabel).toBe('/tháng');
      expect(result.lines[1].unitLabel).toBe('/kWh');
    });

    it('giữ ghi chú của khoản', () => {
      const result = buildCostBreakdown(
        [{ ...rent, note: 'Đã gồm phí quản lý' }],
        1,
      );

      expect(result.lines[0].note).toBe('Đã gồm phí quản lý');
    });
  });

  describe('breakdownExplanation', () => {
    // REQ: BR-MONEY-007 (phải nói rõ giả định, không để hộp đen)
    it('AC-COST-004: câu giải thích nêu số người và khoảng giả định', () => {
      const breakdown = buildCostBreakdown([rent, electricity], 2);
      const explanation = breakdownExplanation(breakdown);

      expect(explanation).toContain('2 người');
      expect(explanation).toContain('khoảng ước tính');
      expect(explanation).toContain('không phải số tiền chính xác');
      expect(explanation).toContain('kWh');
      expect(explanation).toContain('m³');
    });
  });
});
