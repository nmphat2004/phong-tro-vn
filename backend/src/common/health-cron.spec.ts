import { ForbiddenException } from '@nestjs/common';
import { CronController } from './cron.controller';
import { HealthController } from './health.controller';
import type { MaintenanceJob } from '../trust/maintenance.job';

/**
 * `ENG-042` — `/health` cho cron ngoài ping, `/internal/cron/daily` cho cron ngoài
 * chạy job.
 *
 * Vì sao cần: `@Cron` chạy trong tiến trình, nên trên nền tảng ngủ (Render free)
 * lúc 2 giờ sáng process **không tồn tại** và job **không chạy** — `cron` cũng
 * không chạy bù khung giờ bị lỡ. Đó là lý do phải kích hoạt từ ngoài.
 */
describe('Health và cron từ ngoài (ENG-042)', () => {
  describe('HealthController', () => {
    // Ping mỗi 10 phút KHÔNG được tạo truy vấn CSDL
    it('AC-HEALTH-001: /health trả ok và không cần CSDL', () => {
      const controller = new HealthController();

      const result = controller.check();

      expect(result.status).toBe('ok');
      expect(typeof result.uptimeSeconds).toBe('number');
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });

    it('AC-HEALTH-002: uptimeSeconds nhỏ ngay sau khi tạo (nhận ra cold start)', () => {
      const controller = new HealthController();

      expect(controller.check().uptimeSeconds).toBeLessThan(5);
    });
  });

  describe('CronController', () => {
    function makeJob() {
      return {
        runNightly: jest.fn().mockResolvedValue(undefined),
        runNightlyBody: jest.fn().mockResolvedValue(undefined),
      } as unknown as MaintenanceJob;
    }

    const original = process.env.CRON_SECRET;

    afterEach(() => {
      if (original === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = original;
    });

    // REQ: bảo mật — endpoint chạy job nặng, không được mở công khai
    it('AC-CRON-001: thiếu CRON_SECRET trong env thì LUÔN từ chối', () => {
      delete process.env.CRON_SECRET;
      const job = makeJob();
      const controller = new CronController(job);

      expect(() => controller.daily('bat-ky')).toThrow(ForbiddenException);
      // Cấu hình thiếu KHÔNG được biến thành "ai cũng chạy được job"
      expect(
        (job as unknown as { runNightly: jest.Mock }).runNightly,
      ).not.toHaveBeenCalled();
    });

    it('AC-CRON-002: sai secret thì từ chối và không chạy job', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      const job = makeJob();
      const controller = new CronController(job);

      expect(() => controller.daily('khoa-sai')).toThrow(ForbiddenException);
      expect(
        (job as unknown as { runNightly: jest.Mock }).runNightly,
      ).not.toHaveBeenCalled();
    });

    it('AC-CRON-003: không gửi secret thì từ chối', () => {
      process.env.CRON_SECRET = 'khoa-dung';
      const controller = new CronController(makeJob());

      expect(() => controller.daily(undefined)).toThrow(ForbiddenException);
    });

    it('AC-CRON-004: đúng secret thì khởi động job ở NỀN và trả ngay', async () => {
      process.env.CRON_SECRET = 'khoa-dung';
      let resolveJob: () => void = () => undefined;
      const job = {
        // Job chưa xong khi response trả về — đúng hành vi cần (chạy nền)
        runNightlyBody: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              resolveJob = resolve;
            }),
        ),
        runNightly: jest.fn(),
      } as unknown as MaintenanceJob;
      const controller = new CronController(job);

      // Không `await` job: response phải về ngay dù job còn chạy
      const result = controller.daily('khoa-dung');

      expect(result).toEqual({ started: true });
      const calls = job as unknown as {
        runNightlyBody: jest.Mock;
        runNightly: jest.Mock;
      };
      expect(calls.runNightlyBody).toHaveBeenCalledTimes(1);
      // Gọi `runNightlyBody`, không phải `runNightly` (hàm sau có guard
      // DISABLE_CRON — xem AC-CRON-006)
      expect(calls.runNightly).not.toHaveBeenCalled();

      resolveJob();
      // Cho microtask chạy xong để `running` được reset
      await new Promise((resolve) => setImmediate(resolve));
    });

    /**
     * Job mất vài phút; cron ngoài có thể gọi lại trong lúc job trước chưa xong
     * (do timeout phía họ). Hai job song song sẽ cùng ghi bảng điểm uy tín và
     * gửi hai lần thông báo cho người dùng.
     */
    it('AC-CRON-007: đang chạy thì KHÔNG chạy thêm lần nữa', async () => {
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
      const second = controller.daily('khoa-dung');

      expect(second.started).toBe(false);
      const calls = job as unknown as { runNightlyBody: jest.Mock };
      expect(calls.runNightlyBody).toHaveBeenCalledTimes(1);

      resolveJob();
      await new Promise((resolve) => setImmediate(resolve));
      // Chạy xong thì lần gọi sau được nhận lại
      expect(controller.daily('khoa-dung')).toEqual({ started: true });
      resolveJob();
      await new Promise((resolve) => setImmediate(resolve));
    });

    /**
     * `DISABLE_CRON=true` nghĩa là "đừng tự chạy theo lịch", **không** phải "không
     * bao giờ được chạy". Nếu endpoint gọi `runNightly()` thì nó bị guard đó chặn
     * và mất đúng lưới an toàn cần dùng.
     */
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

    // Secret khác độ dài vẫn phải bị chặn, không được so sánh ném lỗi
    it('AC-CRON-005: secret khác độ dài thì từ chối, không ném TypeError', () => {
      process.env.CRON_SECRET = 'khoa-dai-hon-nhieu';
      const controller = new CronController(makeJob());

      expect(() => controller.daily('ngan')).toThrow(ForbiddenException);
    });
  });
});
