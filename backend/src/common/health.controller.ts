import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CAPABILITIES, capabilitiesOf } from '../auth/capabilities';
import { MaintenanceJob } from '../trust/maintenance.job';
import {
  NIGHTLY_KEY,
  isNightlyDue,
  markFailureAlerted,
  markNightlyFailed,
  markNightlyFinished,
  markNightlyStarted,
  nightlyStatus,
  shouldAlertFailure,
} from './lazy-cron';

/**
 * Health check công khai **kiêm chạy job đến hạn** (`ENG-042`, `ENG-043`).
 *
 * **Vì sao `/health` không chạm CSDL khi ping:** ping mỗi 10 phút, 16 giờ/ngày =
 * ~2.900 lượt/tháng. Nếu health check chạy truy vấn nặng thì đó là 2.900 truy vấn
 * không phục vụ ai, và một CSDL chậm sẽ làm health fail rồi bộ cân bằng tải khởi
 * động lại một service vốn tốt.
 *
 * **Vì sao lại kiểm CSDL ở đây:** mỗi lần ping là một cơ hội phát hiện "job đêm đã
 * quá hạn". Truy vấn là **một** `findUnique` theo khoá chính (rẻ, có index), và
 * chỉ khi quá hạn mới làm gì thêm. Đây là cách duy nhất để job định kỳ chạy được
 * trên nền tảng ngủ — xem `lazy-cron.ts`.
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  /** Mốc khởi động, tính bằng ms — đặt ở mức module nên giữ nguyên suốt process. */
  private readonly startedAt = Date.now();

  /**
   * Cờ chặn chạy trùng **trong cùng process**.
   *
   * Cần cả cờ này lẫn `runningSince` trong CSDL: cờ này chặn hai ping đồng thời
   * (nhanh, không tốn truy vấn), `runningSince` chặn khi process vừa restart và
   * lần chạy trước còn dở.
   */
  private jobRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly maintenanceJob: MaintenanceJob,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Liveness probe; also runs the nightly job when overdue',
  })
  async check() {
    // Trạng thái job luôn trả về để debug trên hosting mà không cần vào dashboard:
    // biết ngay "lần chạy thành công gần nhất là khi nào".
    let job = {
      lastRunAt: null as Date | null,
      runningSince: null as Date | null,
      consecutiveFailures: 0,
      lastFailureAlertAt: null as Date | null,
    };
    let jobStarted = false;

    try {
      job = await nightlyStatus(this.prisma);

      if (!this.jobRunning && (await isNightlyDue(this.prisma))) {
        // Đánh dấu TRƯỚC khi chạy, để hai ping đồng thời không cùng khởi động
        await markNightlyStarted(this.prisma);
        this.jobRunning = true;
        jobStarted = true;
        this.logger.log(
          'Job đêm quá hạn — bắt đầu chạy ở nền (kích hoạt bởi ping)',
        );

        // Không await: health phải trả về ngay. Job mất ~8,5 phút.
        void this.maintenanceJob
          .runNightlyBody()
          .then(() => markNightlyFinished(this.prisma))
          .then(() => {
            this.logger.log('Job đêm (kích hoạt bởi ping) xong');
          })
          .catch(async (error: unknown) => {
            const reason =
              error instanceof Error ? error.message : String(error);
            this.logger.error(`Job đêm (kích hoạt bởi ping) LỖI: ${reason}`);
            // Không ghi `lastRunAt`: job lỗi thì dữ liệu vẫn cũ, phải thử lại
            const failures = await markNightlyFailed(this.prisma);
            // `ENG-043`: chỉ báo admin khi lỗi **lặp lại** — job lỗi một lần rồi
            // tự khỏi là chuyện bình thường, báo ngay thì admin học cách bỏ qua.
            await this.alertAdminsIfNeeded(failures, reason);
          })
          .finally(() => {
            this.jobRunning = false;
          });
      }
    } catch (error) {
      // Kiểm CSDL lỗi **không** được làm health fail: health nói về process, còn
      // CSDL là hệ thống bên ngoài.
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Không kiểm được lịch job: ${reason}`);
    }

    return {
      status: 'ok',
      // Giây kể từ lúc process khởi động: sau cold start con số này nhỏ, giúp
      // biết vì sao request đầu tiên chậm ~30 giây.
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
      // `ENG-043`: trạng thái job đến hạn — bằng chứng duy nhất cho biết job có
      // chạy hay không, mà không cần vào dashboard hosting.
      job: {
        lastRunAt: job.lastRunAt,
        runningSince: job.runningSince,
        startedByThisPing: jobStarted,
        // `ENG-043`: cho thấy job đang lỗi liên tiếp bao nhiêu lần — debug trên
        // hosting mà không cần vào dashboard, và là bằng chứng khi báo admin.
        consecutiveFailures: job.consecutiveFailures,
      },
    };
  }

  /**
   * Báo admin khi job lỗi **liên tiếp** (`ENG-043`).
   *
   * **Vì sao cần:** job chạy ở nền, lỗi chỉ vào `logger.error` — không ai đọc log
   * Render hằng ngày. Job lỗi 3 ngày liền thì điểm uy tín, huy hiệu giá, cảnh báo
   * khiếu nại quá hạn đều đứng yên mà không ai biết.
   *
   * **Vì sao chỉ khi vượt ngưỡng:** lỗi một lần rồi tự khỏi là bình thường (mạng
   * chập, Gemini 429). Báo mỗi lần thì admin học cách bỏ qua — đúng thứ cần tránh.
   *
   * **Vì sao không để lỗi báo cáo làm hỏng health:** đây là việc phụ; nếu gửi
   * thông báo lỗi thì chỉ ghi log, không ném ra.
   */
  private async alertAdminsIfNeeded(
    failures: number,
    reason: string,
  ): Promise<void> {
    try {
      const state = await nightlyStatus(this.prisma);
      if (!shouldAlertFailure(state)) return;

      const admins = await this.prisma.user.findMany({
        where: { isDeleted: false, bannedAt: null },
        select: { id: true, role: true, capabilities: true },
      });
      const recipients = admins
        .filter((user) =>
          capabilitiesOf(user).includes(CAPABILITIES.REVIEW_MODERATE),
        )
        .map((user) => user.id);

      for (const userId of recipients) {
        await this.notifications.create({
          userId,
          // Dùng lại loại "máy báo admin có việc" — cùng bản chất
          type: 'ROOM_PENDING_FRAUD',
          title: 'Job đêm lỗi liên tiếp',
          content:
            `[job đêm lỗi] ${NIGHTLY_KEY}\n` +
            `Job bảo trì đã lỗi ${failures} lần liên tiếp. Lỗi gần nhất: ${reason}. ` +
            'Điểm uy tín, huy hiệu giá và cảnh báo khiếu nại quá hạn có thể đang ' +
            'đứng yên — hãy kiểm log và chạy tay.',
          link: '/admin/dashboard',
        });
      }

      await markFailureAlerted(this.prisma);
      this.logger.warn(
        `Đã báo ${recipients.length} admin: job đêm lỗi ${failures} lần liên tiếp`,
      );
    } catch (error) {
      const cause = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Không báo được admin về job lỗi: ${cause}`);
    }
  }
}
