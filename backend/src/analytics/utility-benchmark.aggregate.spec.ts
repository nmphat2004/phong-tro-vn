import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  BENCHMARK_LOOKBACK_MONTHS,
  aggregateUtilityBenchmarks,
} from './utility-benchmark.aggregate';
import type { UtilityBenchmarkService } from './utility-benchmark.service';
import { MIN_BENCHMARK_SAMPLES } from './utility-benchmark';

/**
 * `ENG-031` — job tổng hợp chuẩn đơn giá điện/nước theo quận.
 *
 * Lỗi cũ: `utility_benchmarks` là bảng **dẫn xuất** và **không có gì ghi vào**.
 * Hệ quả: màn `/prices/[district]` và dòng so sánh trong khối chi phí luôn hiện
 * "chưa đủ dữ liệu" — tính năng có API, có giao diện, mà không có số.
 */
describe('aggregateUtilityBenchmarks (ENG-031)', () => {
  const now = new Date('2026-11-30T00:00:00Z');

  function reading(
    address: string,
    kind: 'ELECTRICITY' | 'WATER',
    price = '3500.00',
    waterChargeType: 'PER_M3' | 'PER_MONTH' = 'PER_M3',
  ) {
    return {
      kind,
      unitPrice: new Prisma.Decimal(price),
      room: { address, waterChargeType },
    };
  }

  function makePrisma(readings: unknown[]) {
    return {
      meterReading: { findMany: jest.fn().mockResolvedValue(readings) },
    } as unknown as PrismaService;
  }

  function makeBenchmark(saved = true) {
    return {
      rebuild: jest.fn().mockResolvedValue({ saved }),
    } as unknown as UtilityBenchmarkService;
  }

  /** Đủ ngưỡng 30 hộ cho một quận. */
  const enough = (address: string, kind: 'ELECTRICITY' | 'WATER') =>
    Array.from({ length: MIN_BENCHMARK_SAMPLES }, () => reading(address, kind));

  // REQ: BR-MONEY-011 (chỉ công bố khi n >= 30 hộ)
  it('AC-BENCH-001: đủ 30 hộ thì lưu chuẩn cho quận', async () => {
    const prisma = makePrisma(
      enough('52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM', 'ELECTRICITY'),
    );
    const benchmark = makeBenchmark(true);

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.saved).toBe(1);
    const rebuild = (benchmark as unknown as { rebuild: jest.Mock }).rebuild;
    expect(rebuild).toHaveBeenCalledTimes(1);
    const input = rebuild.mock.calls[0][0] as {
      district: string;
      kind: string;
      period: string;
      values: unknown[];
    };
    expect(input.district).toBe('Quận 1');
    expect(input.kind).toBe('ELECTRICITY');
    expect(input.period).toBe('2026-11');
    expect(input.values).toHaveLength(MIN_BENCHMARK_SAMPLES);
  });

  // Dưới ngưỡng thì KHÔNG gọi rebuild (đỡ một lượt truy vấn vô ích)
  it('AC-BENCH-002: dưới 30 hộ thì bỏ qua, không lưu', async () => {
    const prisma = makePrisma([
      reading('52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM', 'ELECTRICITY'),
    ]);
    const benchmark = makeBenchmark();

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.skipped).toBe(1);
    expect(result.saved).toBe(0);
    const rebuild = (benchmark as unknown as { rebuild: jest.Mock }).rebuild;
    expect(rebuild).not.toHaveBeenCalled();
  });

  // BR-DATA-009: đầu vào chỉ là đơn giá trần, không kèm roomId
  it('AC-BENCH-003: mảng đầu vào chỉ có unitPrice, không kèm id phòng', async () => {
    const prisma = makePrisma(enough('Quận 3, TP.HCM', 'WATER'));
    const benchmark = makeBenchmark();

    await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    const rebuild = (benchmark as unknown as { rebuild: jest.Mock }).rebuild;
    const input = rebuild.mock.calls[0][0] as { values: unknown[] };
    // Mỗi phần tử phải là `Decimal`, không phải object có id
    for (const value of input.values) {
      expect(value).toBeInstanceOf(Prisma.Decimal);
    }
  });

  it('AC-BENCH-004: tách đúng quận và tách riêng điện/nước', async () => {
    const prisma = makePrisma([
      ...enough('Quận 1, TP.HCM', 'ELECTRICITY'),
      ...enough('Quận 1, TP.HCM', 'WATER'),
    ]);
    const benchmark = makeBenchmark();

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    // Hai loại cùng quận là hai chuẩn riêng
    expect(result.saved).toBe(2);
  });

  // Địa chỉ không tách được quận thì không gán bừa
  it('AC-BENCH-005: địa chỉ không có quận thì bỏ qua', async () => {
    const prisma = makePrisma(enough('Địa chỉ không rõ', 'ELECTRICITY'));
    const benchmark = makeBenchmark();

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.saved).toBe(0);
    expect(result.skipped).toBe(0);
    const rebuild = (benchmark as unknown as { rebuild: jest.Mock }).rebuild;
    expect(rebuild).not.toHaveBeenCalled();
  });

  it('AC-BENCH-006: chỉ lấy dữ liệu trong khoảng tháng tra cứu', async () => {
    const prisma = makePrisma([]);

    await aggregateUtilityBenchmarks(prisma, makeBenchmark(), { now });

    const call = (
      prisma as unknown as { meterReading: { findMany: jest.Mock } }
    ).meterReading.findMany.mock.calls[0][0] as {
      where: { period: { gte: Date; lte: Date } };
    };
    expect(call.where.period.lte).toEqual(new Date(Date.UTC(2026, 10, 1)));
    const expectedFrom = new Date(
      Date.UTC(2026, 10 - BENCHMARK_LOOKBACK_MONTHS, 1),
    );
    expect(call.where.period.gte).toEqual(expectedFrom);
  });

  // Một quận lỗi không được làm hỏng cả job
  it('AC-BENCH-007: một quận lỗi thì đếm failed, quận khác vẫn lưu', async () => {
    const prisma = makePrisma([
      ...enough('Quận 1, TP.HCM', 'ELECTRICITY'),
      ...enough('Quận 3, TP.HCM', 'WATER'),
    ]);
    let call = 0;
    const benchmark = {
      rebuild: jest.fn().mockImplementation(() => {
        call += 1;
        if (call === 1) return Promise.reject(new Error('CSDL lỗi'));
        return Promise.resolve({ saved: true });
      }),
    } as unknown as UtilityBenchmarkService;

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.failed).toBe(1);
    expect(result.saved).toBe(1);
  });

  it('AC-BENCH-008: lỗi đọc CSDL thì nuốt, không ném ra job đêm', async () => {
    const prisma = {
      meterReading: {
        findMany: jest.fn().mockRejectedValue(new Error('CSDL lỗi')),
      },
    } as unknown as PrismaService;

    await expect(
      aggregateUtilityBenchmarks(prisma, makeBenchmark(), { now }),
    ).resolves.toEqual({ saved: 0, skipped: 0, failed: 0 });
  });

  // `rebuild` tự từ chối (dưới ngưỡng ở tầng service) thì tính là bỏ qua
  it('AC-BENCH-009: rebuild trả saved=false thì tính vào skipped', async () => {
    const prisma = makePrisma(enough('Quận 1, TP.HCM', 'ELECTRICITY'));
    const benchmark = makeBenchmark(false);

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.saved).toBe(0);
    expect(result.skipped).toBe(1);
  });

  /**
   * `ENG-031`: bỏ giá nước **khoán theo tháng** khỏi rổ đ/m³.
   *
   * `MeterReading.unitPrice` là đơn giá chủ phòng nhập; khi thu nước theo tháng thì
   * con số đó không phải đ/m³ thực (người thuê trả một cục). Trộn vào cùng rổ làm
   * chuẩn công bố sai theo cả hai chiều — kéo lên nếu khoán cao, kéo xuống nếu thấp.
   */
  it('AC-BENCH-020: nước khoán theo tháng KHÔNG vào rổ đ/m³', async () => {
    const address = '52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM';
    // 29 hộ trả theo m³ + 5 hộ khoán tháng: nếu tính cả 34 thì đủ ngưỡng, chỉ tính
    // 29 thì chưa đủ -> phải bị bỏ qua
    const readings = [
      ...Array.from({ length: 29 }, () => reading(address, 'WATER')),
      ...Array.from({ length: 5 }, () =>
        reading(address, 'WATER', '200000.00', 'PER_MONTH'),
      ),
    ];
    const prisma = makePrisma(readings);
    const benchmark = makeBenchmark(true);

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    const rebuild = (benchmark as unknown as { rebuild: jest.Mock }).rebuild;
    expect(rebuild).not.toHaveBeenCalled();
    expect(result.saved).toBe(0);
    expect(result.skipped).toBe(1);
  });

  it('AC-BENCH-021: nước trả theo m³ vẫn được tính bình thường', async () => {
    const address = '52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM';
    const readings = Array.from({ length: MIN_BENCHMARK_SAMPLES }, () =>
      reading(address, 'WATER', '25000.00', 'PER_M3'),
    );
    const prisma = makePrisma(readings);
    const benchmark = makeBenchmark(true);

    const result = await aggregateUtilityBenchmarks(prisma, benchmark, { now });

    expect(result.saved).toBe(1);
    const call = (benchmark as unknown as { rebuild: jest.Mock }).rebuild.mock
      .calls[0][0] as { values: unknown[] };
    expect(call.values).toHaveLength(MIN_BENCHMARK_SAMPLES);
  });
});
