import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from 'src/prisma/prisma.service';
import { MaintenanceJob } from '../trust/maintenance.job';
import {
  isNightlyDue,
  markNightlyFailed,
  markNightlyFinished,
  markNightlyStarted,
  nightlyStatus,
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
            await markNightlyFailed(this.prisma);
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
      },
    };
  }
}
