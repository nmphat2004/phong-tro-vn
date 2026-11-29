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
});
