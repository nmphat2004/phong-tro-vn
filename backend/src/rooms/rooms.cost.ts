import { CostKind, CostUnit, Prisma } from '@prisma/client';

/**
 * Tổng chi phí mỗi tháng (`FR-MONEY-001`).
 *
 * **Vì sao trả về một khoảng, không một con số** (`BR-MONEY-007`): tiền điện và
 * nước phụ thuộc mức sử dụng mà người thuê chưa biết. Đưa ra một con số duy
 * nhất cho "tổng tháng" là **nói dối có hệ thống** — người dùng sẽ tin và bị
 * sốc khi hoá đơn thật cao hơn. Vì vậy tính theo ba mức dùng giả định
 * (thấp / vừa / cao) và trả **khoảng** kèm giả định đã dùng để giải thích được.
 *
 * `BR-MONEY-008`: khoản `ONE_TIME` (phí một lần) **không** cộng vào tổng tháng.
 * Nó chỉ hiện riêng, ghi rõ "một lần".
 */

/** Mức dùng giả định cho điện và nước, theo số người ở. */
export const USAGE_ASSUMPTIONS = {
  /** kWh mỗi người mỗi tháng. */
  electricityPerPerson: { low: 30, medium: 50, high: 80 },
  /** m³ mỗi người mỗi tháng. */
  waterPerPerson: { low: 2, medium: 3, high: 5 },
} as const;

/** Ba mức dùng, dùng chung tên với response. */
export type UsageLevel = 'low' | 'medium' | 'high';

export interface RoomCostItemInput {
  kind: CostKind;
  amount: Prisma.Decimal;
  unit: CostUnit;
  note?: string | null;
}

/** Một khoản đã tính, kèm cách tính để người đọc hiểu vì sao ra số đó. */
export interface CostLine {
  kind: CostKind;
  label: string;
  /** Số tiền một đơn vị (đ/tháng, đ/kWh, đ/m³, đ/người). */
  amount: string;
  unit: CostUnit;
  unitLabel: string;
  /** `true` = cộng thẳng vào tổng tháng (không phụ thuộc mức sử dụng). */
  fixed: boolean;
  /** `true` = phí một lần, KHÔNG nằm trong tổng tháng (`BR-MONEY-008`). */
  oneTime: boolean;
  /** Tiền khoản này ở từng mức dùng; `null` nếu là khoản một lần. */
  perLevel: Record<UsageLevel, string> | null;
  note?: string | null;
}

export interface CostBreakdown {
  /** Tổng tháng theo ba mức dùng. */
  total: Record<UsageLevel, string>;
  /** Tổng các khoản cố định (không phụ thuộc mức dùng). */
  fixedTotal: string;
  /** Phí một lần, tách riêng khỏi tổng tháng (`BR-MONEY-008`). */
  oneTimeTotal: string;
  lines: CostLine[];
  /** Giả định đã dùng, để hiển thị và để người dùng tự đánh giá. */
  assumptions: {
    occupants: number;
    electricityPerPerson: { low: number; medium: number; high: number };
    waterPerPerson: { low: number; medium: number; high: number };
  };
}

/** Nhãn tiếng Việt của từng loại khoản. */
export const COST_KIND_LABELS: Record<CostKind, string> = {
  RENT: 'Tiền thuê',
  ELECTRICITY: 'Tiền điện',
  WATER: 'Tiền nước',
  INTERNET: 'Internet',
  PARKING: 'Gửi xe',
  MANAGEMENT: 'Phí quản lý',
  GARBAGE: 'Rác',
  OTHER: 'Khoản khác',
};

/** Nhãn đơn vị, hiện ngay cạnh số (`BR-MONEY-004`). */
export const COST_UNIT_LABELS: Record<CostUnit, string> = {
  PER_MONTH: '/tháng',
  PER_KWH: '/kWh',
  PER_M3: '/m³',
  PER_PERSON: '/người',
  ONE_TIME: 'một lần',
};

/** Khoản cộng thẳng vào tổng tháng, không phụ thuộc mức dùng. */
function isFixedUnit(unit: CostUnit): boolean {
  return unit === 'PER_MONTH' || unit === 'PER_PERSON';
}

/**
 * Tiền một khoản ở một mức dùng.
 *
 * Chỉ `PER_KWH` và `PER_M3` mới phụ thuộc mức dùng; các đơn vị khác trả cùng
 * một số ở mọi mức. Đây chính là chỗ `BR-MONEY-005` bảo vệ: **chỉ cộng cùng
 * đơn vị**, khác đơn vị thì phải nhân trước.
 */
export function amountAtLevel(
  item: RoomCostItemInput,
  level: UsageLevel,
  occupants: number,
): Prisma.Decimal {
  if (item.unit === 'PER_PERSON') {
    return item.amount.times(occupants);
  }
  if (item.unit === 'PER_KWH') {
    const kwh = USAGE_ASSUMPTIONS.electricityPerPerson[level] * occupants;
    return item.amount.times(kwh);
  }
  if (item.unit === 'PER_M3') {
    const m3 = USAGE_ASSUMPTIONS.waterPerPerson[level] * occupants;
    return item.amount.times(m3);
  }
  // PER_MONTH và ONE_TIME: số tiền không đổi
  return item.amount;
}

/**
 * Dựng bảng chi phí đầy đủ.
 *
 * Hàm thuần: cùng đầu vào cho cùng đầu ra, không đọc DB, không đọc giờ hệ
 * thống — test được và chạy lại cho kết quả giống nhau.
 */
export function buildCostBreakdown(
  items: RoomCostItemInput[],
  occupants = 1,
): CostBreakdown {
  const safeOccupants = Math.max(1, Math.floor(occupants));

  const lines: CostLine[] = items.map((item) => {
    const oneTime = item.unit === 'ONE_TIME';
    const fixed = isFixedUnit(item.unit);

    // BR-MONEY-008: khoản một lần không có "tổng tháng" nào cả
    const perLevel = oneTime
      ? null
      : {
          low: amountAtLevel(item, 'low', safeOccupants).toFixed(2),
          medium: amountAtLevel(item, 'medium', safeOccupants).toFixed(2),
          high: amountAtLevel(item, 'high', safeOccupants).toFixed(2),
        };

    return {
      kind: item.kind,
      label: COST_KIND_LABELS[item.kind],
      amount: item.amount.toFixed(2),
      unit: item.unit,
      unitLabel: COST_UNIT_LABELS[item.unit],
      fixed,
      oneTime,
      perLevel,
      note: item.note ?? null,
    };
  });

  const monthly = lines.filter((line) => !line.oneTime);
  const sumFor = (level: UsageLevel): Prisma.Decimal =>
    monthly.reduce(
      (total, line) => total.plus(new Prisma.Decimal(line.perLevel![level])),
      new Prisma.Decimal(0),
    );

  const fixedTotal = monthly
    .filter((line) => line.fixed)
    .reduce(
      (total, line) => total.plus(new Prisma.Decimal(line.perLevel!.medium)),
      new Prisma.Decimal(0),
    );

  const oneTimeTotal = lines
    .filter((line) => line.oneTime)
    .reduce(
      (total, line) => total.plus(new Prisma.Decimal(line.amount)),
      new Prisma.Decimal(0),
    );

  return {
    total: {
      low: sumFor('low').toFixed(2),
      medium: sumFor('medium').toFixed(2),
      high: sumFor('high').toFixed(2),
    },
    fixedTotal: fixedTotal.toFixed(2),
    oneTimeTotal: oneTimeTotal.toFixed(2),
    lines,
    assumptions: {
      occupants: safeOccupants,
      electricityPerPerson: { ...USAGE_ASSUMPTIONS.electricityPerPerson },
      waterPerPerson: { ...USAGE_ASSUMPTIONS.waterPerPerson },
    },
  };
}

/**
 * Câu giải thích vì sao là khoảng (`BR-MONEY-007`).
 *
 * Phải nói rõ **giả định** đang dùng, nếu không thì con số vẫn là hộp đen.
 */
export function breakdownExplanation(breakdown: CostBreakdown): string {
  const { occupants, electricityPerPerson, waterPerPerson } =
    breakdown.assumptions;

  return (
    `Đây là khoảng ước tính cho ${occupants} người, không phải số tiền chính xác. ` +
    `Giả định mỗi người dùng ${electricityPerPerson.low}–${electricityPerPerson.high} kWh ` +
    `điện và ${waterPerPerson.low}–${waterPerPerson.high} m³ nước mỗi tháng. ` +
    `Số tiền thực phụ thuộc mức sử dụng của bạn.`
  );
}
