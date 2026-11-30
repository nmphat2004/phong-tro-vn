import { ConflictException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  QUOTA_COUNTED_STATUSES,
  ROOM_QUOTA,
  assertCanCreateRoom,
  assertQuotaConfig,
  countUsedQuota,
  getQuota,
  isOverQuota,
  limitFor,
  quotaMessage,
  remainingOf,
} from './rooms.quota';

/**
 * FR-ROOM-011 / `BR-ROOM-012`: giới hạn **cứng** số tin đang hiển thị theo mức
 * xác minh.
 *
 * Trước đây `fake-listing.service.ts` chỉ **trừ điểm** khi chủ đăng dồn dập —
 * tức là vẫn cho đăng, trong khi giao diện ghi "Đăng tin miễn phí" không giới
 * hạn. Người dùng hiểu sai rồi bị gắn cờ gian lận mà không biết vì sao.
 */
describe('rooms.quota (FR-ROOM-011)', () => {
  function makePrisma(
    overrides: {
      isVerified?: boolean;
      used?: number;
    } = {},
  ) {
    return {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          isVerified: overrides.isVerified ?? false,
        }),
      },
      room: {
        count: jest.fn().mockResolvedValue(overrides.used ?? 0),
      },
    } as unknown as PrismaService;
  }

  describe('hạn mức', () => {
    // REQ: BR-ROOM-012 (10 tin đã xác minh, 3 tin chưa)
    it('AC-ROOM-020: hạn mức 10 cho đã xác minh, 3 cho chưa', () => {
      expect(limitFor(true)).toBe(10);
      expect(limitFor(false)).toBe(3);
      expect(ROOM_QUOTA).toEqual({ verified: 10, unverified: 3 });
    });

    it('cấu hình đúng: đã xác minh được nhiều tin hơn', () => {
      expect(() => assertQuotaConfig()).not.toThrow();
    });

    it('số còn lại không âm dù đã vượt', () => {
      expect(remainingOf(2, 3)).toBe(1);
      expect(remainingOf(3, 3)).toBe(0);
      expect(remainingOf(5, 3)).toBe(0);
    });

    it('vượt hạn mức khi đã dùng bằng hoặc hơn hạn mức', () => {
      expect(isOverQuota(2, 3)).toBe(false);
      expect(isOverQuota(3, 3)).toBe(true);
      expect(isOverQuota(4, 3)).toBe(true);
    });
  });

  describe('đếm tin đang dùng', () => {
    // Chỉ tin ĐANG HIỂN THỊ mới chiếm chỗ
    it('AC-ROOM-021: chỉ đếm tin AVAILABLE và PENDING, bỏ tin đã ẩn/đã thuê/đã xoá', async () => {
      const prisma = makePrisma();

      await countUsedQuota(prisma, 'owner1');

      const count = (prisma.room.count as jest.Mock).mock.calls[0][0] as {
        where: Record<string, unknown>;
      };
      expect(count.where.ownerId).toBe('owner1');
      // Tin đã xoá mềm không chiếm chỗ
      expect(count.where.deletedAt).toBeNull();
      expect(count.where.status).toEqual({
        in: [...QUOTA_COUNTED_STATUSES],
      });
      expect(QUOTA_COUNTED_STATUSES).toEqual(['AVAILABLE', 'PENDING']);
    });

    it('chủ lâu năm đã cho thuê hết thì KHÔNG bị chặn oan', async () => {
      // 5 tin nhưng tất cả đã RENTED → không tin nào đang hiển thị
      const prisma = makePrisma({ used: 0, isVerified: false });
      const quota = await getQuota(prisma, 'owner1');

      expect(quota.used).toBe(0);
      expect(quota.remaining).toBe(3);
    });
  });

  describe('getQuota', () => {
    it('trả đủ used/limit/remaining/mức xác minh', async () => {
      const prisma = makePrisma({ used: 2, isVerified: false });
      const quota = await getQuota(prisma, 'owner1');

      expect(quota).toEqual({
        used: 2,
        limit: 3,
        remaining: 1,
        isVerified: false,
        verificationLevel: 'UNVERIFIED',
      });
    });

    it('tài khoản đã xác minh có hạn mức 10', async () => {
      const prisma = makePrisma({ used: 4, isVerified: true });
      const quota = await getQuota(prisma, 'owner1');

      expect(quota.limit).toBe(10);
      expect(quota.remaining).toBe(6);
      expect(quota.verificationLevel).toBe('VERIFIED');
    });

    it('không tìm thấy user thì coi như chưa xác minh', async () => {
      const prisma = {
        user: { findUnique: jest.fn().mockResolvedValue(null) },
        room: { count: jest.fn().mockResolvedValue(0) },
      } as unknown as PrismaService;

      const quota = await getQuota(prisma, 'khong-ton-tai');

      expect(quota.isVerified).toBe(false);
      expect(quota.limit).toBe(3);
    });
  });

  describe('assertCanCreateRoom', () => {
    it('chưa đủ hạn mức thì cho tạo', async () => {
      const prisma = makePrisma({ used: 2, isVerified: false });

      await expect(
        assertCanCreateRoom(prisma, 'owner1'),
      ).resolves.toBeUndefined();
    });

    // REQ: BR-ROOM-012 (vượt ngưỡng trả 409)
    it('AC-ROOM-022: đủ hạn mức thì chặn bằng 409 kèm hướng dẫn', async () => {
      const prisma = makePrisma({ used: 3, isVerified: false });

      await expect(
        assertCanCreateRoom(prisma, 'owner1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('câu báo lỗi nêu cả số đang dùng, hạn mức và cách tăng', async () => {
      const prisma = makePrisma({ used: 3, isVerified: false });

      await expect(assertCanCreateRoom(prisma, 'owner1')).rejects.toThrow(
        /3\/3/,
      );

      /**
       * `ENG-023`: câu này từng ghi "xác minh **số điện thoại**", nhưng hệ thống
       * chỉ xác minh **email**. Người dùng đi tìm ô nhập số điện thoại mà không
       * có, rồi bỏ cuộc với hạn mức 3 tin. Test cũ khẳng định đúng câu sai ấy —
       * nên sửa test này chính là sửa lỗi.
       */
      await expect(assertCanCreateRoom(prisma, 'owner1')).rejects.toThrow(
        /Xác minh email/,
      );
      await expect(assertCanCreateRoom(prisma, 'owner1')).rejects.not.toThrow(
        /số điện thoại/,
      );
    });

    it('đã xác minh mà đủ 10 tin thì cũng bị chặn', async () => {
      const prisma = makePrisma({ used: 10, isVerified: true });

      await expect(
        assertCanCreateRoom(prisma, 'owner1'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    // Dùng 409 chứ không 403: người dùng CÓ quyền đăng tin, chỉ là hết chỗ
    it('không dùng 403 — người dùng không bị cấm, chỉ hết chỗ', async () => {
      const prisma = makePrisma({ used: 3, isVerified: false });

      const error = await assertCanCreateRoom(prisma, 'owner1').catch(
        (caught: unknown) =>
          caught as { status?: number; getStatus?: () => number },
      );

      // 409 = xung đột trạng thái; 403 sẽ khiến người dùng tưởng bị cấm
      const status = error?.getStatus?.() ?? error?.status;
      expect(status).toBe(409);
    });
  });

  describe('quotaMessage', () => {
    it('tài khoản chưa xác minh được hướng dẫn xác minh', () => {
      const message = quotaMessage({
        used: 3,
        limit: 3,
        remaining: 0,
        isVerified: false,
        verificationLevel: 'UNVERIFIED',
      });

      expect(message).toContain('3/3');
      expect(message).toContain('chưa xác minh');
      // `ENG-023`: kênh xác minh thật là EMAIL, không phải số điện thoại
      expect(message).toContain('Xác minh email');
      expect(message).not.toContain('số điện thoại');
    });

    it('tài khoản đã xác minh được hướng dẫn ẩn bớt tin cũ', () => {
      const message = quotaMessage({
        used: 10,
        limit: 10,
        remaining: 0,
        isVerified: true,
        verificationLevel: 'VERIFIED',
      });

      expect(message).toContain('10/10');
      expect(message).toContain('đã xác minh');
      expect(message).toContain('ẩn hoặc đánh dấu đã cho thuê');
    });
  });
});
