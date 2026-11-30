import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { REDIS_CLIENT } from '../../common/redis.module';
import type Redis from 'ioredis';

/**
 * Tiền tố khoá cache trạng thái tài khoản trong Redis.
 *
 * Có tiền tố để không đụng khoá của bộ đếm rate limit (`throttle:*`) trong cùng
 * một Redis.
 */
const ACCOUNT_CACHE_PREFIX = 'account-state:';

/**
 * Cache trạng thái tài khoản theo `userId` (`ENG-040`).
 *
 * **Vì sao cần cache:** JWT là stateless — muốn biết tài khoản vừa bị khoá phải
 * hỏi CSDL. Hỏi mỗi request là thêm một truy vấn vào **mọi** endpoint, kể cả
 * tìm kiếm công khai.
 *
 * **Vì sao TTL 60 giây vẫn an toàn:** `invalidate()` xoá cache của một người ngay
 * khi admin khoá họ, nên **khoá có hiệu lực tức thì**. TTL chỉ là lưới an toàn
 * cho trường hợp trạng thái đổi bằng đường khác (sửa CSDL trực tiếp, hoặc nhiều
 * instance backend khi scale). Nếu không có `invalidate()` thì TTL 60 giây là
 * một lỗ: người vừa bị khoá vì gian lận vẫn dùng được thêm 1 phút.
 *
 * **Chỉ cache kết quả "còn hiệu lực".** Tài khoản đang bị khoá **không** được
 * cache: nếu cache cả trạng thái khoá thì mở khoá xong người dùng vẫn bị chặn
 * thêm 60 giây nữa mà không hiểu vì sao — lỗi khó hiểu hơn nhiều so với việc
 * một người bị khoá chờ thêm 1 phút.
 */

interface ActiveCacheEntry {
  expiresAt: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  /** userId → lúc hết hạn cache. Chỉ chứa tài khoản **còn hiệu lực**. */
  private readonly activeCache = new Map<string, ActiveCacheEntry>();
  private readonly TTL_MS = 60_000;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    /**
     * `API-008`/`ENG-040`: có Redis thì cache trạng thái tài khoản dùng chung
     * giữa các instance. `@Optional()` để test cũ và môi trường không có Redis
     * vẫn chạy — thiếu client thì rơi về `activeCache` trong bộ nhớ.
     */
    @Optional()
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis | null = null,
  ) {
    const jwtSecret = configService.get<string>('JWT_SECRET');
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not defined in environment variables');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtSecret,
    });
  }

  /**
   * `ENG-040`: token cũ của tài khoản **vừa bị khoá** không được dùng tiếp.
   *
   * Trước đây hàm này chỉ trả payload, không chạm CSDL. Hệ quả: admin khoá một
   * tài khoản thì người đó vẫn đăng tin, nhắn tin, đánh giá được tới khi token
   * hết hạn (7 ngày) — tức là "khoá" không có tác dụng thật.
   *
   * `BR-REC-002`: `bannedAt` = admin khoá, `isDeleted` = người dùng tự xoá; cả
   * hai đều phải bị chặn.
   */
  async validate(payload: any) {
    const userId = payload?.sub as string | undefined;
    if (!userId) {
      return { id: undefined, email: payload?.email, role: payload?.role };
    }

    // `API-008`/`ENG-040`: có Redis thì trạng thái tài khoản là **dùng chung**
    // giữa các instance, nên `invalidate()` ở một instance có hiệu lực cho tất cả.
    if (this.canUseRedis()) {
      const active = await this.isActiveInRedis(userId);
      if (active === true) return this.toUser(userId, payload);
      if (active === false) {
        this.logger.warn(
          `Chặn token của tài khoản không còn hiệu lực ${userId}`,
        );
        return null;
      }
      // `null`: Redis không dùng được → rơi xuống đường bộ nhớ bên dưới
    }

    const cached = this.activeCache.get(userId);
    if (cached && Date.now() < cached.expiresAt) {
      return this.toUser(userId, payload);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isDeleted: true, bannedAt: true },
    });

    // Tài khoản không còn: token của người đã xoá hẳn
    if (!user) return null;

    if (user.isDeleted || user.bannedAt) {
      // Không cache: mở khoá phải có hiệu lực ngay
      this.logger.warn(`Chặn token của tài khoản không còn hiệu lực ${userId}`);
      return null;
    }

    this.activeCache.set(userId, { expiresAt: Date.now() + this.TTL_MS });
    return this.toUser(userId, payload);
  }

  /** Redis sẵn sàng nhận lệnh chưa — `ready` chứ không phải "đã tạo". */
  private canUseRedis(): boolean {
    return Boolean(this.redis && this.redis.status === 'ready');
  }

  /**
   * Đọc trạng thái tài khoản từ Redis.
   *
   * - `true`: còn hiệu lực (đã có trong cache dùng chung)
   * - `false`: bị khoá/đã xoá
   * - `null`: **không kết luận được** (Redis lỗi) → chỗ gọi tự hỏi CSDL
   *
   * Phải phân biệt ba trạng thái này: coi "Redis lỗi" là "tài khoản bị khoá" sẽ
   * đá mọi người dùng ra khi Redis sập.
   */
  private async isActiveInRedis(userId: string): Promise<boolean | null> {
    if (!this.redis) return null;
    try {
      const value = await this.redis.get(`${ACCOUNT_CACHE_PREFIX}${userId}`);
      if (value === 'banned') return false;
      if (value === 'active') return true;

      // Chưa có trong cache: hỏi CSDL rồi ghi lại (chỉ ghi khi còn hiệu lực)
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isDeleted: true, bannedAt: true },
      });
      if (!user) return false;

      if (user.isDeleted || user.bannedAt) return false;

      await this.redis.set(
        `${ACCOUNT_CACHE_PREFIX}${userId}`,
        'active',
        'PX',
        this.TTL_MS,
      );
      return true;
    } catch {
      return null;
    }
  }

  /** Dựng `req.user` — giữ nguyên hình dạng cũ để guard/controller không phải đổi. */
  private toUser(userId: string, payload: any) {
    return { id: userId, email: payload?.email, role: payload?.role };
  }

  /**
   * Xoá cache của một người — gọi khi admin khoá/mở khoá tài khoản (`ENG-040`).
   *
   * Không có hàm này thì khoá tài khoản **trễ tới 60 giây**, và đó là lỗ thật:
   * người bị khoá vì gian lận vẫn đăng tin được thêm 1 phút sau khi admin bấm.
   * Test E2E `AC-AUTH-047` phát hiện đúng lỗ này.
   *
   * **Có Redis thì xoá ở Redis**, không chỉ bộ nhớ của instance này: đó chính là
   * lý do `API-008`/`ENG-040` cần Redis. Không chờ được (`void`), nên hàm vẫn
   * đồng bộ và `AdminService` không phải đổi.
   */
  invalidate(userId: string): void {
    this.activeCache.delete(userId);

    if (this.canUseRedis() && this.redis) {
      // Không await: `toggleUserBan` là hàm đồng bộ ở chỗ gọi. Xoá hỏng thì
      // TTL 60 giây vẫn là lưới an toàn.
      void this.redis
        .del(`${ACCOUNT_CACHE_PREFIX}${userId}`)
        .catch((error: unknown) => {
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `Không xoá được cache Redis của ${userId}: ${reason}`,
          );
        });
    }
  }
}
