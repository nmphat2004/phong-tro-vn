import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

/**
 * Health check công khai (`ENG-042`).
 *
 * **Vì sao cần:** dịch vụ chạy free tier (Render) sẽ **ngủ sau 15 phút không có
 * request vào**. Cron ngoài ping mỗi 10 phút để giữ nó thức — nhưng **không được
 * ping vào một route có truy vấn CSDL**:
 *
 * - Ping `/rooms` mỗi 10 phút, 16 giờ/ngày = **~2.900 truy vấn CSDL/tháng** chỉ
 *   để giữ process sống. Không phục vụ người dùng nào.
 * - Ping vào `/auth/login` sẽ đụng rate limit 10/phút.
 *
 * Route này **không chạm CSDL, không xác thực**, nên rẻ và không bao giờ tự làm
 * mình chậm. Trả `uptimeSeconds` để phân biệt "vừa cold start" với "đã chạy lâu"
 * khi debug deploy.
 *
 * **Cố ý KHÔNG kiểm CSDL ở đây.** Health check mà phụ thuộc CSDL thì CSDL chậm
 * sẽ làm health fail và bộ cân bằng tải tưởng service chết — rồi khởi động lại
 * một service vốn vẫn tốt. Muốn kiểm sâu thì dùng endpoint riêng, không dùng
 * route mà cron gọi mỗi 10 phút.
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  /** Mốc khởi động, tính bằng ms — đặt ở mức module nên giữ nguyên suốt process. */
  private readonly startedAt = Date.now();

  @Get()
  @ApiOperation({ summary: 'Liveness probe (no database access)' })
  check() {
    return {
      status: 'ok',
      // Giây kể từ lúc process khởi động: sau cold start con số này nhỏ, giúp
      // biết vì sao request đầu tiên chậm ~30 giây.
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
    };
  }
}
