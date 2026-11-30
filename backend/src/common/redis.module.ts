import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Kết nối Redis dùng chung (`API-008`, `ENG-040`).
 *
 * **Vì sao cần Redis:** hai thứ đang giữ trạng thái trong bộ nhớ tiến trình đều
 * sai khi chạy nhiều hơn một instance backend:
 *
 * - **Bộ đếm rate limit** (`@nestjs/throttler`): mỗi instance đếm riêng, nên
 *   `limit: 100/phút` thành `100 × số instance`. Kẻ dò mật khẩu chỉ cần gửi đều
 *   cho nhiều instance là vượt giới hạn. Rate limit mà đếm cục bộ thì **không
 *   phải rate limit**.
 * - **Cache trạng thái tài khoản** (`JwtStrategy.activeCache`): `invalidate()`
 *   chỉ xoá cache ở instance đã xử lý request khoá; các instance khác vẫn cho
 *   token của người vừa bị khoá sống tới 60 giây.
 *
 * **Vì sao TUỲ CHỌN, không bắt buộc:** `REDIS_URL` không có thì mọi thứ chạy
 * như cũ với bộ nhớ trong tiến trình. Nhờ vậy dev, test và CI **không cần dựng
 * Redis**, và một người mới clone repo vẫn chạy được ngay. Đây là cùng tinh thần
 * `LC-004` (chưa dùng Redis khi chỉ có một instance) nhưng đã sẵn đường bật.
 *
 * **Vì sao KHÔNG để app sập khi Redis không kết nối được:** Redis là lớp tăng
 * tốc/phối hợp, không phải nguồn sự thật. Mất Redis thì nên quay về bộ nhớ và
 * ghi cảnh báo, chứ không làm cả API ngừng phục vụ.
 */

/** Mã inject cho client Redis (hoặc `null` khi chưa cấu hình). */
export const REDIS_CLIENT = 'REDIS_CLIENT';

/**
 * Tạo client Redis từ `REDIS_URL`, hoặc `null` nếu chưa cấu hình.
 *
 * `lazyConnect: false` + `maxRetriesPerRequest: 1`: nếu Redis chết thì lệnh lỗi
 * nhanh để chỗ gọi kịp rơi về bộ nhớ, thay vì treo request của người dùng.
 */
export function createRedisClient(config: ConfigService): Redis | null {
  const url = config.get<string>('REDIS_URL');
  if (!url) return null;

  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    // Không retry vô hạn: hàng đợi lệnh dài ra sẽ treo request
    retryStrategy: (times) => Math.min(times * 200, 2_000),
  });

  client.on('error', (error: Error) => {
    // Không log URL (có thể chứa mật khẩu)
    new Logger('Redis').warn(`Redis lỗi: ${error.message}`);
  });

  client.connect().catch((error: unknown) => {
    const reason = error instanceof Error ? error.message : String(error);
    new Logger('Redis').warn(
      `Không kết nối được Redis (${reason}) — dùng bộ nhớ trong tiến trình`,
    );
  });

  return client;
}

/** Bọc vòng đời để đóng kết nối khi app tắt. */
@Injectable()
export class RedisLifecycle implements OnModuleDestroy {
  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis | null) {}

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}

/**
 * Module Redis dùng chung.
 *
 * `@Global()` là **bắt buộc**, không phải tiện tay: `JwtStrategy` (trong
 * `AuthModule`) inject `REDIS_CLIENT`, và nó đánh dấu `@Optional()` để test cũ
 * chạy được khi không có Redis. Hệ quả là nếu module này **không** global thì
 * `AuthModule` không thấy provider, `REDIS_CLIENT` thành `null` **mà không báo
 * lỗi** — Redis chạy, backend kết nối được, nhưng cache tài khoản vẫn nằm trong
 * bộ nhớ. Đã gặp đúng lỗi này khi kiểm thật: khoá `account-state:*` không xuất
 * hiện trong Redis dù `REDIS_URL` đã đặt.
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: createRedisClient,
    },
    RedisLifecycle,
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
