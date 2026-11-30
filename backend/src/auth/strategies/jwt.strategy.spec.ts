import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from './jwt.strategy';

/**
 * `ENG-040` — token của tài khoản **vừa bị khoá** không được dùng tiếp.
 *
 * Lỗi cũ: `validate()` chỉ đọc payload, không chạm CSDL. Admin khoá một tài
 * khoản thì người đó vẫn đăng tin, nhắn tin, đánh giá được tới khi token hết
 * hạn — tức "khoá" không có tác dụng thật.
 */
describe('JwtStrategy.validate (ENG-040)', () => {
  const config = {
    get: jest.fn((key: string) =>
      key === 'JWT_SECRET' ? 'khoa-thu-nghiem' : undefined,
    ),
  } as unknown as ConfigService;

  function makePrisma(
    rows: { isDeleted: boolean; bannedAt: Date | null } | null,
  ) {
    return {
      user: { findUnique: jest.fn().mockResolvedValue(rows) },
    } as unknown as PrismaService;
  }

  const payload = { sub: 'u1', email: 'a@b.c', role: 'RENTER' };

  // REQ: BR-REC-002 (tài khoản bị admin khoá không dùng được)
  it('AC-AUTH-040: tài khoản bị KHOÁ thì token bị từ chối', async () => {
    const prisma = makePrisma({ isDeleted: false, bannedAt: new Date() });
    const strategy = new JwtStrategy(config, prisma);

    await expect(strategy.validate(payload)).resolves.toBeNull();
  });

  // người dùng tự xoá tài khoản cũng phải bị chặn
  it('AC-AUTH-041: tài khoản đã TỰ XOÁ thì token bị từ chối', async () => {
    const prisma = makePrisma({ isDeleted: true, bannedAt: null });
    const strategy = new JwtStrategy(config, prisma);

    await expect(strategy.validate(payload)).resolves.toBeNull();
  });

  it('AC-AUTH-042: tài khoản không còn trong CSDL thì token bị từ chối', async () => {
    const prisma = makePrisma(null);
    const strategy = new JwtStrategy(config, prisma);

    await expect(strategy.validate(payload)).resolves.toBeNull();
  });

  it('AC-AUTH-043: tài khoản còn hiệu lực thì trả user như cũ', async () => {
    const prisma = makePrisma({ isDeleted: false, bannedAt: null });
    const strategy = new JwtStrategy(config, prisma);

    await expect(strategy.validate(payload)).resolves.toEqual({
      id: 'u1',
      email: 'a@b.c',
      role: 'RENTER',
    });
  });

  // Không truy vấn CSDL cho mỗi request — cache 60 giây
  it('AC-AUTH-044: tài khoản còn hiệu lực được cache, không hỏi CSDL mỗi request', async () => {
    const prisma = makePrisma({ isDeleted: false, bannedAt: null });
    const strategy = new JwtStrategy(config, prisma);

    await strategy.validate(payload);
    await strategy.validate(payload);
    await strategy.validate(payload);

    const findUnique = (
      prisma as unknown as { user: { findUnique: jest.Mock } }
    ).user.findUnique;
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  // Mở khoá phải có hiệu lực NGAY, không chờ cache hết hạn
  it('AC-AUTH-045: trạng thái KHOÁ không bị cache — mở khoá có hiệu lực ngay', async () => {
    const prisma = makePrisma({ isDeleted: false, bannedAt: null });
    const strategy = new JwtStrategy(config, prisma);

    // Lần 1: còn hiệu lực (vào cache)
    await strategy.validate(payload);

    // Admin khoá tài khoản; cache cũ vẫn còn nhưng đây là hành vi có chủ đích:
    // tối đa 60 giây. Điều KHÔNG được xảy ra là cache trạng thái khoá.
    const bannedPrisma = makePrisma({ isDeleted: false, bannedAt: new Date() });
    const bannedStrategy = new JwtStrategy(config, bannedPrisma);

    await expect(bannedStrategy.validate(payload)).resolves.toBeNull();

    // Gọi lại: vẫn phải hỏi CSDL (không cache kết quả khoá)
    await bannedStrategy.validate(payload);
    const findUnique = (
      bannedPrisma as unknown as { user: { findUnique: jest.Mock } }
    ).user.findUnique;
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  // Payload thiếu sub (token dị dạng) không được làm sập guard
  it('AC-AUTH-046: token thiếu sub không ném lỗi', async () => {
    const prisma = makePrisma(null);
    const strategy = new JwtStrategy(config, prisma);

    await expect(
      strategy.validate({ email: 'a@b.c', role: 'RENTER' }),
    ).resolves.toEqual({ id: undefined, email: 'a@b.c', role: 'RENTER' });
  });

  /**
   * `API-008`/`ENG-040` phần Redis: cache trạng thái tài khoản dùng **chung**
   * giữa các instance.
   */
  describe('có Redis (API-008, ENG-040)', () => {
    function makeRedis(overrides: Record<string, unknown> = {}) {
      return {
        status: 'ready',
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        ...overrides,
      } as never;
    }

    it('AC-AUTH-050: Redis nói tài khoản còn hiệu lực thì không hỏi CSDL', async () => {
      const prisma = makePrisma({ isDeleted: false, bannedAt: null });
      const redis = makeRedis({ get: jest.fn().mockResolvedValue('active') });
      const strategy = new JwtStrategy(config, prisma, redis);

      const user = await strategy.validate(payload);

      expect(user).toEqual({ id: 'u1', email: 'a@b.c', role: 'RENTER' });
      const findUnique = (
        prisma as unknown as { user: { findUnique: jest.Mock } }
      ).user.findUnique;
      expect(findUnique).not.toHaveBeenCalled();
    });

    // Khoá tài khoản ở MỘT instance phải có hiệu lực ở mọi instance
    it('AC-AUTH-051: Redis nói tài khoản bị chặn thì từ chối token', async () => {
      const prisma = makePrisma({ isDeleted: false, bannedAt: null });
      const redis = makeRedis({ get: jest.fn().mockResolvedValue('banned') });
      const strategy = new JwtStrategy(config, prisma, redis);

      await expect(strategy.validate(payload)).resolves.toBeNull();
    });

    it('AC-AUTH-052: lần đầu thì hỏi CSDL rồi ghi cache vào Redis', async () => {
      const prisma = makePrisma({ isDeleted: false, bannedAt: null });
      const redis = makeRedis({ get: jest.fn().mockResolvedValue(null) });
      const strategy = new JwtStrategy(config, prisma, redis);

      await strategy.validate(payload);

      const set = (redis as unknown as { set: jest.Mock }).set;
      expect(set).toHaveBeenCalledTimes(1);
      expect(set.mock.calls[0][0]).toBe('account-state:u1');
      expect(set.mock.calls[0][1]).toBe('active');
    });

    // Coi "Redis lỗi" là "bị khoá" sẽ đá mọi người dùng ra khi Redis sập
    it('AC-AUTH-053: Redis lỗi thì rơi về CSDL, KHÔNG đá người dùng ra', async () => {
      const prisma = makePrisma({ isDeleted: false, bannedAt: null });
      const redis = makeRedis({
        get: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      });
      const strategy = new JwtStrategy(config, prisma, redis);

      await expect(strategy.validate(payload)).resolves.toEqual({
        id: 'u1',
        email: 'a@b.c',
        role: 'RENTER',
      });
    });

    it('AC-AUTH-054: invalidate xoá cache ở Redis, không chỉ trong bộ nhớ', () => {
      const prisma = makePrisma({ isDeleted: false, bannedAt: null });
      const redis = makeRedis();
      const strategy = new JwtStrategy(config, prisma, redis);

      strategy.invalidate('u1');

      const del = (redis as unknown as { del: jest.Mock }).del;
      expect(del).toHaveBeenCalledWith('account-state:u1');
    });
  });
});
