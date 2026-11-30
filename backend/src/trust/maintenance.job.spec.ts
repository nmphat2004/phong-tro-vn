import { PrismaService } from 'src/prisma/prisma.service';
import { PriceEstimateService } from '../analytics/price-estimate.service';
import { SavedSearchService } from '../recommendation/saved-search.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UtilityBenchmarkService } from '../analytics/utility-benchmark.service';
import { TrustService } from './trust.service';
import { MaintenanceJob } from './maintenance.job';

/**
 * Job đêm (`FR-TRUST-003`, `FR-PRICE-004`).
 *
 * Trọng tâm kiểm: **một chủ phòng lỗi không được làm hỏng cả đêm**. Nếu lỗi ném
 * lên, Nest dừng job và từ đó không ai được tính lại nữa — hỏng im lặng, tệ hơn
 * hỏng ồn ào.
 */
/** Mock SavedSearchService cho job dem. */
function makeSavedSearch(): SavedSearchService {
  return {
    runAlerts: jest.fn().mockResolvedValue({ notified: 0, skipped: 0 }),
  } as unknown as SavedSearchService;
}

/** Mock NotificationsService — job đêm báo admin khi khiếu nại quá hạn. */
function makeNotifications(): NotificationsService {
  return {
    create: jest.fn().mockResolvedValue({}),
  } as unknown as NotificationsService;
}

/** Mock UtilityBenchmarkService — `ENG-031` tổng hợp chuẩn điện nước. */
function makeBenchmark(): UtilityBenchmarkService {
  return {
    rebuild: jest.fn().mockResolvedValue({ saved: false }),
  } as unknown as UtilityBenchmarkService;
}

describe('MaintenanceJob', () => {
  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      room: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ ownerId: 'owner1' }, { ownerId: 'owner2' }]),
      },
      ...overrides,
    } as unknown as PrismaService;
  }

  function makeJob(
    prisma: PrismaService,
    trustOverrides: Record<string, unknown> = {},
    priceOverrides: Record<string, unknown> = {},
  ) {
    const trust = {
      recompute: jest.fn().mockResolvedValue({}),
      ...trustOverrides,
    } as unknown as TrustService;
    const price = {
      save: jest.fn().mockResolvedValue({}),
      ...priceOverrides,
    } as unknown as PriceEstimateService;

    return {
      job: new MaintenanceJob(
        prisma,
        trust,
        price,
        makeSavedSearch(),
        makeNotifications(),
        makeBenchmark(),
      ),
      trust,
      price,
    };
  }

  describe('recomputeAllTrustScores', () => {
    it('AC-JOB-001: tính cho mọi chủ phòng có tin', async () => {
      const prisma = makePrisma();
      const { job, trust } = makeJob(prisma);

      const result = await job.recomputeAllTrustScores();

      expect(result).toEqual({ done: 2, failed: 0 });
      expect(
        (trust as unknown as { recompute: jest.Mock }).recompute,
      ).toHaveBeenCalledTimes(2);
    });

    // Điểm cốt lõi: lỗi một chủ không được dừng cả mẻ
    it('AC-JOB-002: một chủ lỗi thì những chủ khác VẪN được tính', async () => {
      const prisma = makePrisma();
      const { job, trust } = makeJob(prisma, {
        recompute: jest
          .fn()
          .mockRejectedValueOnce(new Error('CSDL lỗi'))
          .mockResolvedValueOnce({}),
      });

      const result = await job.recomputeAllTrustScores();

      expect(result).toEqual({ done: 1, failed: 1 });
      // Không ném lên — nếu ném thì job dừng và không ai được tính nữa
      expect(
        (trust as unknown as { recompute: jest.Mock }).recompute,
      ).toHaveBeenCalledTimes(2);
    });

    it('không có chủ nào thì không làm gì, không lỗi', async () => {
      const prisma = makePrisma({
        room: { findMany: jest.fn().mockResolvedValue([]) },
      });
      const { job } = makeJob(prisma);

      await expect(job.recomputeAllTrustScores()).resolves.toEqual({
        done: 0,
        failed: 0,
      });
    });

    it('chỉ lấy chủ có tin chưa xoá, không trùng', async () => {
      const prisma = makePrisma();
      const { job } = makeJob(prisma);

      await job.recomputeAllTrustScores();

      const call = (prisma.room.findMany as jest.Mock).mock.calls[0][0] as {
        where: Record<string, unknown>;
        distinct: string[];
      };
      expect(call.where).toEqual({ deletedAt: null });
      expect(call.distinct).toEqual(['ownerId']);
    });
  });

  describe('recomputeStalePriceEstimates', () => {
    function prismaWithRooms(rooms: unknown[]) {
      return {
        room: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce(rooms)
            // Lần gọi thứ hai là tìm tin lân cận
            .mockResolvedValue([{ price: '3000000' }, { price: '4000000' }]),
        },
      } as unknown as PrismaService;
    }

    it('AC-JOB-003: tin có toạ độ và diện tích thì được ước lượng', async () => {
      const prisma = prismaWithRooms([
        { id: 'r1', lat: 10.78, lng: 106.7, area: 25, price: '3500000' },
      ]);
      const { job, price } = makeJob(prisma);

      const result = await job.recomputeStalePriceEstimates();

      expect(result.computed).toBe(1);
      expect(
        (price as unknown as { save: jest.Mock }).save,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          roomId: 'r1',
          sampleSize: 2,
        }) as unknown,
      );
    });

    // Ước lượng khi thiếu toạ độ/diện tích là số bịa — bỏ qua thay vì lưu số sai
    it('AC-JOB-004: tin THIẾU toạ độ hoặc diện tích thì bỏ qua', async () => {
      const prisma = prismaWithRooms([
        { id: 'r1', lat: null, lng: null, area: 25, price: '3500000' },
        { id: 'r2', lat: 10.78, lng: 106.7, area: null, price: '3500000' },
      ]);
      const { job, price } = makeJob(prisma);

      const result = await job.recomputeStalePriceEstimates();

      expect(result).toEqual({ computed: 0, skipped: 2 });
      expect(
        (price as unknown as { save: jest.Mock }).save,
      ).not.toHaveBeenCalled();
    });

    it('không có tin lân cận thì bỏ qua, không lưu số 0', async () => {
      const prisma = {
        room: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              { id: 'r1', lat: 10.78, lng: 106.7, area: 25, price: '3500000' },
            ])
            .mockResolvedValue([]),
        },
      } as unknown as PrismaService;
      const { job, price } = makeJob(prisma);

      const result = await job.recomputeStalePriceEstimates();

      expect(result).toEqual({ computed: 0, skipped: 1 });
      expect(
        (price as unknown as { save: jest.Mock }).save,
      ).not.toHaveBeenCalled();
    });

    it('một tin lỗi không làm hỏng cả mẻ', async () => {
      const prisma = prismaWithRooms([
        { id: 'r1', lat: 10.78, lng: 106.7, area: 25, price: '3500000' },
        { id: 'r2', lat: 10.78, lng: 106.7, area: 30, price: '4000000' },
      ]);
      // Không destructure `price` (không dùng trực tiếp) — mock đã truyền vào
      const { job } = makeJob(
        prisma,
        {},
        {
          save: jest
            .fn()
            .mockRejectedValueOnce(new Error('CSDL lỗi'))
            .mockResolvedValueOnce({}),
        },
      );

      const result = await job.recomputeStalePriceEstimates();

      // Tin thứ hai vẫn được lưu
      expect(result.computed).toBe(1);
    });

    it('chỉ xét tin đang hiển thị và chưa xoá', async () => {
      const prisma = prismaWithRooms([]);
      const { job } = makeJob(prisma);

      await job.recomputeStalePriceEstimates();

      const call = (prisma.room.findMany as jest.Mock).mock.calls[0][0] as {
        where: Record<string, unknown>;
      };
      expect(call.where).toMatchObject({
        deletedAt: null,
        status: 'AVAILABLE',
      });
    });
  });

  describe('runNightly', () => {
    it('DISABLE_CRON=true thì bỏ qua — dùng cho test và môi trường không muốn job', async () => {
      const previous = process.env.DISABLE_CRON;
      process.env.DISABLE_CRON = 'true';
      const prisma = makePrisma();
      const { job, trust } = makeJob(prisma);

      await job.runNightly();

      expect(
        (trust as unknown as { recompute: jest.Mock }).recompute,
      ).not.toHaveBeenCalled();
      process.env.DISABLE_CRON = previous;
    });
  });

  /**
   * `ENG-016` + `API-003`: job đêm phải dọn `fraud_scores` cũ và đối soát
   * `avgRating`. Thiếu hai việc này thì dữ liệu dẫn xuất lệch **vĩnh viễn** mà
   * không ai biết.
   */
  describe('runDataReconcile', () => {
    it('AC-API-039: job đêm gọi cả dọn và đối soát', async () => {
      const prisma = makePrisma({
        fraudScore: { deleteMany: jest.fn().mockResolvedValue({ count: 3 }) },
        room: {
          findMany: jest.fn().mockResolvedValue([]),
          // `recalculateRoomRating` gọi update — mock đủ
          update: jest.fn().mockResolvedValue({}),
        },
      });
      const { job } = makeJob(prisma);

      const result = await job.runDataReconcile();

      expect(result.pruned).toBe(3);
      expect(result.checked).toBe(0);
      expect(result.fixed).toBe(0);
    });
  });
});
