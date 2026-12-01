import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CronController } from './cron.controller';
import { HealthController } from './health.controller';
import {
  FAILURE_ALERT_THRESHOLD,
  NIGHTLY_INTERVAL_HOURS,
  RUNNING_TIMEOUT_MINUTES,
  isNightlyDue,
  markNightlyFailed,
  markNightlyFinished,
  markNightlyStarted,
  shouldAlertFailure,
} from './lazy-cron';
import type { MaintenanceJob } from '../trust/maintenance.job';
import type { NotificationsService } from '../notifications/notifications.service';

/**
 * `ENG-042`/`ENG-043` — `/health` kiêm chạy job đến hạn, `/internal/cron/daily`
 * chạy tay.
 *
 * Vì sao đổi khỏi `@Cron`: nó chạy trong tiến trình nên chỉ bắn khi process sống
 * đúng giây phút đó. Trên Render free, instance ngủ sau 15 phút và tự restart bất
 * cứ lúc nào — ba ngày liền job 9:00 sáng đều lỡ. Cách mới gắn việc định kỳ vào
 * request đang có (ping 10 phút), nên không bao giờ lỡ.
 */
describe('Health, lazy cron và cron từ ngoài (ENG-042, ENG-043)', () => {
  /** Prisma giả cho bảng `system_state`. */
  function makePrisma(state?: {
    lastRunAt: Date | null;
    runningSince?: Date | null;
  }) {
    return {
      systemState: {
        findUnique: jest.fn().mockResolvedValue(
          state
            ? {
                lastRunAt: state.lastRunAt,
                runningSince: state.runningSince ?? null,
              }
            : null,
        ),
        upsert: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaService;
  }

  function makeJob() {
    return {
      runNightly: jest.fn().mockResolvedValue(undefined),
      runNightlyBody: jest.fn().mockResolvedValue(undefined),
    } as unknown as MaintenanceJob;
  }

  function makeNotifications() {
    return {
      create: jest.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;
  }

  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

  describe('isNightlyDue', () => {
    it('AC-CRON-010: chưa từng chạy thì đến hạn', async () => {
      const prisma = makePrisma();
      await expect(isNightlyDue(prisma)).resolves.toBe(true);
    });

    it('AC-CRON-011: vừa chạy xong thì CHƯA đến hạn', async () => {
      const prisma = makePrisma({ lastRunAt: hoursAgo(1) });
      await expect(isNightlyDue(prisma)).resolves.toBe(false);
    });

    it('AC-CRON-012: quá 20 giờ thì đến hạn', async () => {
      const prisma = makePrisma({
        lastRunAt: hoursAgo(NIGHTLY_INTERVAL_HOURS + 1),
      });
      await expect(isNightlyDue(prisma)).resolves.toBe(true);
    });

    /**
     * Vì sao 20 giờ chứ không 24: nếu lần trước chạy 10:20 thì 24 giờ sau là 10:20
     * hôm sau — trượt ra ngoài khung dịch vụ thức (7:00–23:00) là mất một ngày.
     */
    it('AC-CRON-013: mốc 21 giờ trước vẫn đến hạn (không chờ đủ 24)', async () => {
      const prisma = makePrisma({ lastRunAt: hoursAgo(21) });
      await expect(isNightlyDue(prisma)).resolves.toBe(true);
    });

    // Chặn hai lần chạy chồng nhau
    it('AC-CRON-014: đang chạy thì KHÔNG chạy chồng', async () => {
      const prisma = makePrisma({
        lastRunAt: hoursAgo(30),
        runningSince: new Date(),
      });
      await expect(isNightlyDue(prisma)).resolves.toBe(false);
    });

    /**
     * Nếu process bị Render kill giữa chừng, `runningSince` kẹt mãi và job không
     * bao giờ chạy lại. Quá hạn chết thì phải cho chạy lại.
     */
    it('AC-CRON-015: cờ đang chạy quá hạn chết thì cho chạy lại', async () => {
      const prisma = makePrisma({
        lastRunAt: hoursAgo(30),
        runningSince: new Date(
          Date.now() - (RUNNING_TIMEOUT_MINUTES + 5) * 60_000,
        ),
      });
      await expect(isNightlyDue(prisma)).resolves.toBe(true);
    });
  });

  describe('đánh dấu trạng thái', () => {
    it('AC-CRON-016: bắt đầu thì ghi runningSince, KHÔNG ghi lastRunAt', async () => {
      const prisma = makePrisma();

      await markNightlyStarted(prisma);

      const call = (prisma as unknown as { systemState: { upsert: jest.Mock } })
        .systemState.upsert.mock.calls[0][0] as {
        update: Record<string, unknown>;
      };
      expect(call.update.runningSince).toBeInstanceOf(Date);
      expect(call.update).not.toHaveProperty('lastRunAt');
    });

    it('AC-CRON-017: xong thì ghi lastRunAt và xoá runningSince', async () => {
      const prisma = makePrisma();

      await markNightlyFinished(prisma);

      const call = (prisma as unknown as { systemState: { upsert: jest.Mock } })
        .systemState.upsert.mock.calls[0][0] as {
        update: Record<string, unknown>;
      };
      expect(call.update.lastRunAt).toBeInstanceOf(Date);
      expect(call.update.runningSince).toBeNull();
    });

    /**
     * Job lỗi thì dữ liệu vẫn cũ → KHÔNG được ghi `lastRunAt`, nếu không job sẽ
     * im lặng bỏ qua 20 giờ tiếp theo.
     */
    it('AC-CRON-018: lỗi thì tăng bộ đếm, không ghi lastRunAt', async () => {
      const prisma = {
        systemState: {
          update: jest.fn().mockResolvedValue({ consecutiveFailures: 1 }),
        },
      } as unknown as PrismaService;

      await markNightlyFailed(prisma);

      const call = (prisma as unknown as { systemState: { update: jest.Mock } })
        .systemState.update.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(call.data.runningSince).toBeNull();
      expect(call.data.consecutiveFailures).toEqual({ increment: 1 });
      expect(call.data).not.toHaveProperty('lastRunAt');
    });

    it('AC-CRON-019: xong thì đặt lại bộ đếm lỗi về 0', async () => {
      const prisma = makePrisma();

      await markNightlyFinished(prisma);

      const call = (prisma as unknown as { systemState: { upsert: jest.Mock } })
        .systemState.upsert.mock.calls[0][0] as {
        update: Record<string, unknown>;
      };
      expect(call.update.consecutiveFailures).toBe(0);
    });
  });

  /**
   * `ENG-043`: chỉ báo admin khi lỗi **lặp lại**. Job lỗi một lần rồi tự khỏi là
   * bình thường (mạng chập, Gemini 429); báo mỗi lần thì admin học cách bỏ qua.
   */
  describe('cảnh báo lỗi liên tiếp', () => {
    it('AC-CRON-020: dưới ngưỡng thì KHÔNG báo', () => {
      expect(
        shouldAlertFailure({
          consecutiveFailures: 2,
          lastFailureAlertAt: null,
        }),
      ).toBe(false);
    });

    it('AC-CRON-021: đạt ngưỡng và chưa từng báo thì BÁO', () => {
      expect(
        shouldAlertFailure({
          consecutiveFailures: FAILURE_ALERT_THRESHOLD,
          lastFailureAlertAt: null,
        }),
      ).toBe(true);
    });

    // Không có mốc này thì mỗi lần ping lại gửi một thông báo
    it('AC-CRON-022: vừa báo xong thì KHÔNG báo lại', () => {
      expect(
        shouldAlertFailure({
          consecutiveFailures: FAILURE_ALERT_THRESHOLD,
          lastFailureAlertAt: new Date(),
        }),
      ).toBe(false);
    });

    it('AC-CRON-023: báo cách đây hơn 20 giờ thì báo lại', () => {
      expect(
        shouldAlertFailure({
          consecutiveFailures: FAILURE_ALERT_THRESHOLD,
          lastFailureAlertAt: new Date(Date.now() - 21 * 3_600_000),
        }),
      ).toBe(true);
    });
  });

  describe('HealthController', () => {
    it('AC-HEALTH-001: /health trả ok và trạng thái job', async () => {
      const controller = new HealthController(
        makePrisma(),
        makeJob(),
        makeNotifications(),
      );

      const result = await controller.check();

      expect(result.status).toBe('ok');
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(result.job).toBeDefined();
    });

    // REQ: ENG-043 — ping là cơ hội phát hiện job quá hạn
    it('AC-HEALTH-003: job quá hạn thì ping khởi động job ở nền', async () => {
      const prisma = makePrisma(); // chưa từng chạy → đến hạn
      const job = makeJob();
      const controller = new HealthController(prisma, job, makeNotifications());

      const result = await controller.check();

      expect(result.job.startedByThisPing).toBe(true);
      const body = job as unknown as { runNightlyBody: jest.Mock };
      expect(body.runNightlyBody).toHaveBeenCalledTimes(1);
      // Cho microtask chạy
      await new Promise((resolve) => setImmediate(resolve));
    });

    it('AC-HEALTH-004: job chưa đến hạn thì ping KHÔNG chạy job', async () => {
      const prisma = makePrisma({ lastRunAt: hoursAgo(1) });
      const job = makeJob();
      const controller = new HealthController(prisma, job, makeNotifications());

      const result = await controller.check();

      expect(result.job.startedByThisPing).toBe(false);
      expect(
        (job as unknown as { runNightlyBody: jest.Mock }).runNightlyBody,
      ).not.toHaveBeenCalled();
    });

    /**
     * Health nói về **process**; CSDL là hệ thống bên ngoài. CSDL lỗi không được
     * làm health fail, nếu không bộ cân bằng tải sẽ khởi động lại service tốt.
     */
    it('AC-HEALTH-005: CSDL lỗi thì health vẫn trả ok', async () => {
      const prisma = {
        systemState: {
          findUnique: jest.fn().mockRejectedValue(new Error('CSDL lỗi')),
        },
      } as unknown as PrismaService;
      const controller = new HealthController(
        prisma,
        makeJob(),
        makeNotifications(),
      );

      const result = await controller.check();

      expect(result.status).toBe('ok');
    });
  });

  describe('CronController', () => {
    const original = process.env.CRON_SECRET;

    afterEach(() => {
      if (original === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = original;
    });

    it('AC-CRON-001: thiếu CRON_SECRET trong env thì LUÔN từ chối', () => {
      delete process.env.CRON_SECRET;
      const job = makeJob();
      const controller = new CronController(job);

      expect(() => controller.daily('bat-ky')).toThrow(ForbiddenException);
      expect(
        (job as unknown as { runNightlyBody: jest.Mock }).runNightlyBody,
      ).not.toHaveBeenCalled();
    });

    it('AC-CRON-002: sai secret thì từ chối', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      const controller = new CronController(makeJob());

      expect(() => controller.daily('khoa-sai')).toThrow(ForbiddenException);
    });

    it('AC-CRON-003: không gửi secret thì từ chối', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      const controller = new CronController(makeJob());

      expect(() => controller.daily(undefined)).toThrow(ForbiddenException);
    });

    it('AC-CRON-004: đúng secret thì khởi động job ở NỀN và trả ngay', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      let resolveJob: () => void = () => undefined;
      const job = {
        runNightlyBody: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              resolveJob = resolve;
            }),
        ),
        runNightly: jest.fn(),
      } as unknown as MaintenanceJob;
      const controller = new CronController(job);

      expect(controller.daily('khoa-dung')).toEqual({ started: true });
      const calls = job as unknown as {
        runNightlyBody: jest.Mock;
        runNightly: jest.Mock;
      };
      expect(calls.runNightlyBody).toHaveBeenCalledTimes(1);
      // Gọi `runNightlyBody`, không phải `runNightly` (hàm sau có guard
      // DISABLE_CRON — xem AC-CRON-006)
      expect(calls.runNightly).not.toHaveBeenCalled();

      resolveJob();
      return new Promise((resolve) => setImmediate(resolve));
    });

    /** `DISABLE_CRON=true` = "đừng tự chạy theo lịch", không phải "cấm chạy". */
    it('AC-CRON-006: DISABLE_CRON=true vẫn chạy được qua endpoint', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      const previous = process.env.DISABLE_CRON;
      process.env.DISABLE_CRON = 'true';
      const job = makeJob();
      const controller = new CronController(job);

      try {
        expect(controller.daily('khoa-dung')).toEqual({ started: true });
        expect(
          (job as unknown as { runNightlyBody: jest.Mock }).runNightlyBody,
        ).toHaveBeenCalledTimes(1);
      } finally {
        if (previous === undefined) delete process.env.DISABLE_CRON;
        else process.env.DISABLE_CRON = previous;
      }
    });

    it('AC-CRON-007: đang chạy thì KHÔNG chạy thêm lần nữa', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      let resolveJob: () => void = () => undefined;
      const job = {
        runNightlyBody: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              resolveJob = resolve;
            }),
        ),
        runNightly: jest.fn(),
      } as unknown as MaintenanceJob;
      const controller = new CronController(job);

      expect(controller.daily('khoa-dung')).toEqual({ started: true });
      expect(controller.daily('khoa-dung').started).toBe(false);
      expect(
        (job as unknown as { runNightlyBody: jest.Mock }).runNightlyBody,
      ).toHaveBeenCalledTimes(1);

      resolveJob();
      return new Promise((resolve) => setImmediate(resolve));
    });

    it('AC-CRON-005: secret khác độ dài vẫn bị chặn', () => {
      process.env.CRON_SECRET = 'khoa-dai-hon-nhieu';
      const controller = new CronController(makeJob());

      expect(() => controller.daily('ngan')).toThrow(ForbiddenException);
    });
  });
});
