import { RedisThrottlerStorage } from './redis-throttler.storage';
import type Redis from 'ioredis';

/**
 * `API-008` — bộ đếm rate limit chia sẻ giữa các instance backend.
 *
 * Lỗi cũ: `ThrottlerModule` đếm trong bộ nhớ tiến trình. Chạy 3 instance thì
 * `limit: 100/phút` thành **300/phút** trên thực tế, và kẻ dò mật khẩu chỉ cần
 * gửi đều cho các instance là vượt qua. Rate limit đếm cục bộ thì không phải
 * rate limit.
 */
describe('RedisThrottlerStorage (API-008)', () => {
  /** Client Redis giả — đủ cho các lệnh mà storage dùng. */
  function makeRedis(overrides: Record<string, jest.Mock> = {}) {
    return {
      status: 'ready',
      incr: jest.fn().mockResolvedValue(1),
      pexpire: jest.fn().mockResolvedValue(1),
      pttl: jest.fn().mockResolvedValue(60_000),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      ...overrides,
    } as unknown as Redis;
  }

  const args = (key = 'ip-1') => [key, 60_000, 3, 10_000, 'default'] as const;

  // REQ: API-008 (giới hạn phải đếm chung, không đếm riêng mỗi instance)
  it('AC-THROTTLE-001: đếm qua Redis khi Redis sẵn sàng', async () => {
    const redis = makeRedis({ incr: jest.fn().mockResolvedValue(2) });
    const storage = new RedisThrottlerStorage(redis);

    const result = await storage.increment(...args());

    expect(result.totalHits).toBe(2);
    // Khoá có tiền tố riêng để không đụng khoá cache tài khoản
    const incr = (redis as unknown as { incr: jest.Mock }).incr;
    expect(incr.mock.calls[0][0]).toBe('throttle:default:ip-1');
  });

  // Cửa sổ KHÔNG được gia hạn mỗi lần đếm, nếu không giới hạn thành vô nghĩa
  it('AC-THROTTLE-002: chỉ đặt hạn cửa sổ ở lần đếm đầu', async () => {
    const redis = makeRedis({ incr: jest.fn().mockResolvedValue(1) });
    const storage = new RedisThrottlerStorage(redis);

    await storage.increment(...args());
    const pexpire = (redis as unknown as { pexpire: jest.Mock }).pexpire;
    expect(pexpire).toHaveBeenCalledTimes(1);

    // Lần đếm thứ hai (incr trả 2) không được đặt lại hạn
    (redis as unknown as { incr: jest.Mock }).incr.mockResolvedValue(2);
    await storage.increment(...args());
    expect(pexpire).toHaveBeenCalledTimes(1);
  });

  it('AC-THROTTLE-003: vượt giới hạn thì bị chặn', async () => {
    const redis = makeRedis({ incr: jest.fn().mockResolvedValue(4) });
    const storage = new RedisThrottlerStorage(redis);

    // limit = 3, totalHits = 4 -> vượt
    const result = await storage.increment(...args());

    expect(result.isBlocked).toBe(true);
    expect(result.timeToBlockExpire).toBeGreaterThan(0);
  });

  // Redis sập thì API vẫn phải chạy — rate limit yếu hơn còn hơn API chết
  it('AC-THROTTLE-004: Redis lỗi thì rơi về bộ nhớ, không ném lỗi', async () => {
    const redis = makeRedis({
      incr: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    });
    const storage = new RedisThrottlerStorage(redis);

    const result = await storage.increment(...args());

    // Bộ nhớ vẫn đếm được lần đầu
    expect(result.totalHits).toBe(1);
    expect(result.isBlocked).toBe(false);
  });

  it('AC-THROTTLE-005: chưa cấu hình Redis thì dùng bộ nhớ ngay', async () => {
    const storage = new RedisThrottlerStorage(null);

    const first = await storage.increment(...args());
    const second = await storage.increment(...args());

    expect(first.totalHits).toBe(1);
    expect(second.totalHits).toBe(2);
  });

  it('AC-THROTTLE-006: Redis đang "connecting" thì không chờ (tránh treo request)', async () => {
    const redis = makeRedis({ status: 'connecting' } as never);
    const storage = new RedisThrottlerStorage(redis);

    const result = await storage.increment(...args());

    // Dùng bộ nhớ, không gọi Redis
    expect(result.totalHits).toBe(1);
    const incr = (redis as unknown as { incr: jest.Mock }).incr;
    expect(incr).not.toHaveBeenCalled();
  });
});
