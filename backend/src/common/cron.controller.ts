import {
  Controller,
  ForbiddenException,
  Headers,
  Logger,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MaintenanceJob } from '../trust/maintenance.job';

/**
 * Kích hoạt job đêm từ **bên ngoài** (`ENG-042`).
 *
 * **Vì sao cần:** `@Cron` của NestJS chạy **trong tiến trình**, nên nó chỉ bắn khi
 * process còn sống. Dịch vụ free tier ngủ sau 15 phút không có request — nghĩa là
 * lúc 2 giờ sáng (UTC) process **không tồn tại** và job **không chạy**. Và
 * `cron` không chạy bù khung giờ bị lỡ, nên hôm đó mất luôn.
 *
 * Endpoint này để chạy **tay** khi nghi job đã lỡ (hoặc để cron ngoài gọi).
 *
 * **Bảo mật:** phải có `CRON_SECRET` trong header `x-cron-secret`. Nếu biến môi
 * trường không đặt, endpoint **luôn từ chối** — cấu hình thiếu không được biến
 * thành "ai cũng chạy được job".
 *
 * **Chạy NỀN, trả về ngay (202).** Đã đo trên máy: job chạy **hơn 5 phút** (6 việc
 * trên toàn CSDL, có gọi AI ước lượng giá). Nếu chạy đồng bộ thì:
 * - Render/Vercel có timeout ~100 giây → request đứt giữa chừng
 * - cron-job.org/UptimeRobot timeout ~30 giây → báo lỗi dù job vẫn đang chạy
 * - Người gọi tưởng job hỏng và gọi lại → chạy trùng
 *
 * Trả `202 Accepted` + `started: true` là đúng ngữ nghĩa HTTP: "đã nhận, đang
 * làm". Kết quả nằm ở **log**, không ở response.
 */
@ApiTags('Health')
@Controller('internal/cron')
export class CronController {
  private readonly logger = new Logger(CronController.name);

  /**
   * Chặn chạy trùng: nếu job đang chạy thì lần gọi sau **không** khởi động thêm.
   *
   * Cần vì job mất vài phút, và cron ngoài có thể gọi lại trong lúc job trước
   * chưa xong (do timeout phía họ) — hai job chạy song song sẽ cùng ghi bảng
   * `landlord_trust_scores`, gửi hai lần thông báo cho người dùng.
   */
  private running = false;

  constructor(private readonly maintenanceJob: MaintenanceJob) {}

  @Post('daily')
  @ApiOperation({
    summary:
      'Start the nightly maintenance job in background (requires CRON_SECRET)',
  })
  daily(@Headers('x-cron-secret') secret?: string) {
    const expected = process.env.CRON_SECRET;

    if (!expected) {
      this.logger.warn('CRON_SECRET chưa đặt — từ chối chạy job từ ngoài');
      throw new ForbiddenException(
        'Endpoint cron chưa được cấu hình (thiếu CRON_SECRET)',
      );
    }

    if (!secret || !timingSafeEqual(secret, expected)) {
      this.logger.warn('Sai CRON_SECRET — từ chối chạy job');
      throw new ForbiddenException('Sai mã cron');
    }

    if (this.running) {
      this.logger.warn('Job đêm đang chạy — bỏ qua lần gọi này');
      return { started: false, reason: 'Job đang chạy' };
    }

    this.running = true;
    const startedAt = Date.now();
    this.logger.log('Cron ngoài: nhận yêu cầu, chạy job đêm ở nền');

    // Gọi `runNightlyBody()`, KHÔNG phải `runNightly()`: hàm sau có guard
    // `DISABLE_CRON` và sẽ bỏ qua, làm endpoint này vô dụng đúng lúc cần nhất.
    //
    // `void` có chủ đích: không chờ, để response trả về trong vài ms. Lỗi được
    // nuốt vào log — job ném lỗi thì người gọi đã nhận 202 rồi, không còn ai để
    // báo; log là nơi duy nhất còn kiểm được.
    void this.maintenanceJob
      .runNightlyBody()
      .then(() => {
        this.logger.log(
          `Cron ngoài: xong job đêm sau ${Date.now() - startedAt} ms`,
        );
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Cron ngoài: job đêm LỖI sau ${Date.now() - startedAt} ms: ${reason}`,
        );
      })
      .finally(() => {
        this.running = false;
      });

    return { started: true };
  }
}

/**
 * So sánh hai chuỗi mà thời gian chạy **không** phụ thuộc vị trí ký tự khác đầu
 * tiên. Với secret thì điều này chặn việc dò từng ký tự qua thời gian phản hồi.
 *
 * Không dùng `timingSafeEqual` của `node:crypto` vì nó **ném lỗi** khi hai buffer
 * khác độ dài — và chính độ dài cũng là thông tin không nên lộ.
 */
function timingSafeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const max = Math.max(a.length, b.length);
  for (let index = 0; index < max; index += 1) {
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return diff === 0;
}
