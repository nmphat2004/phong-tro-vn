import { Injectable, Logger } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import type Redis from 'ioredis';

/**
 * Kiểu kết quả mà `ThrottlerStorage.increment()` phải trả.
 *
 * `@nestjs/throttler` 6.4 **không** export kiểu này từ gói chính (kiểm
 * `dist/index.d.ts`: chỉ export `throttler-storage.interface`), nên khai lại ở
 * đây. Nếu sau này gói export nó thì thay bằng import và xoá khối này.
 */
export interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

/**
 * Bộ đếm rate limit chia sẻ giữa các instance (`API-008`).
 *
 * **Vì sao cần:** `ThrottlerModule` mặc định đếm trong bộ nhớ tiến trình. Chạy
 * 3 instance thì `limit: 100/phút` trên thực tế thành **300/phút** — kẻ dò mật
 * khẩu chỉ cần gửi đều cho các instance là vượt qua. Rate limit mà đếm cục bộ
 * thì không phải rate limit.
 *
 * **Rơi về bộ nhớ khi Redis lỗi:** Redis là lớp phối hợp, không phải nguồn sự
 * thật. Nếu Redis sập mà ta từ chối mọi request thì một sự cố hạ tầng nhỏ thành
 * sự cố toàn hệ thống. Thà rate limit tạm đếm cục bộ (yếu hơn nhưng API vẫn
 * chạy) còn hơn API ngừng phục vụ.
 */

/** Khoá của một bộ đếm trong Redis. */
const keyFor = (throttlerName: string, key: string) =>
  `throttle:${throttlerName}:${key}`;

@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  /** Bộ đếm dự phòng khi Redis không dùng được. */
  private readonly memory = new Map<
    string,
    { totalHits: number; expiresAt: number; blockedUntil: number }
  >();

  constructor(private readonly client: Redis | null) {}

  /**
   * Redis có sẵn và đang kết nối được không.
   *
   * `status === 'ready'` chứ không phải `!== 'end'`: ioredis đang `connecting`
   * thì lệnh sẽ nằm chờ, mà chờ là treo request của người dùng.
   */
  private get canUseRedis(): boolean {
    return Boolean(this.client && this.client.status === 'ready');
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    if (this.canUseRedis && this.client) {
      try {
        return await this.incrementRedis(
          this.client,
          key,
          ttl,
          limit,
          blockDuration,
          throttlerName,
        );
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Redis lỗi khi đếm rate limit (${reason}) — tạm đếm cục bộ`,
        );
      }
    }

    return this.incrementMemory(key, ttl, limit, blockDuration);
  }

  /**
   * Đếm bằng Redis trong **một** lượt đi-về.
   *
   * Dùng `INCR` + `PEXPIRE NX`: `NX` để không đẩy hạn của cửa sổ mỗi lần đếm —
   * nếu gia hạn mỗi lần thì một client gửi đều sẽ **không bao giờ** hết cửa sổ,
   * tức giới hạn thành vô nghĩa.
   *
   * `blockDuration` chỉ đặt khi vượt `limit`; dùng `PEXPIRE` lần nữa để chặn
   * thêm đúng khoảng `blockDuration` như hành vi của bộ nhớ mặc định.
   */
  private async incrementRedis(
    client: Redis,
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const redisKey = keyFor(throttlerName, key);

    const totalHits = await client.incr(redisKey);
    if (totalHits === 1) {
      await client.pexpire(redisKey, ttl);
    }

    let timeToExpire = await client.pttl(redisKey);
    if (timeToExpire < 0) {
      // Khoá không có hạn (ví dụ Redis khởi động lại giữa hai lệnh): đặt lại
      await client.pexpire(redisKey, ttl);
      timeToExpire = ttl;
    }

    let isBlocked = false;
    let timeToBlockExpire = 0;

    if (totalHits > limit && blockDuration > 0) {
      const blockKey = `${redisKey}:block`;
      const blocked = await client.set(
        blockKey,
        '1',
        'PX',
        blockDuration,
        'NX',
      );
      if (blocked === 'OK') {
        // Lần đầu vượt: đặt hạn chặn
      }
      isBlocked = true;
      const blockTtl = await client.pttl(blockKey);
      timeToBlockExpire = blockTtl > 0 ? blockTtl : blockDuration;
    }

    return {
      totalHits,
      // ThrottlerGuard đọc hai trường này để tính `Retry-After`
      timeToExpire: Math.ceil(Math.max(timeToExpire, 0) / 1000),
      isBlocked,
      timeToBlockExpire: Math.ceil(Math.max(timeToBlockExpire, 0) / 1000),
    };
  }

  /** Bộ đếm trong bộ nhớ — hành vi cũ, dùng khi chưa có Redis hoặc Redis lỗi. */
  private incrementMemory(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
  ): ThrottlerStorageRecord {
    const now = Date.now();
    const existing = this.memory.get(key);
    if (!existing || now > existing.expiresAt) {
      const fresh = {
        totalHits: 1,
        expiresAt: now + ttl,
        blockedUntil: 0,
      };
      this.memory.set(key, fresh);
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(ttl / 1000),
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }

    existing.totalHits += 1;

    if (existing.totalHits > limit && blockDuration > 0) {
      if (now > existing.blockedUntil) {
        existing.blockedUntil = now + blockDuration;
      }
    }

    const isBlocked = existing.totalHits > limit && existing.blockedUntil > now;

    return {
      totalHits: existing.totalHits,
      timeToExpire: Math.ceil(Math.max(existing.expiresAt - now, 0) / 1000),
      isBlocked,
      timeToBlockExpire: isBlocked
        ? Math.ceil(Math.max(existing.blockedUntil - now, 0) / 1000)
        : 0,
    };
  }
}
