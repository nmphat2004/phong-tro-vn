import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MIN_RESOLUTION_LENGTH,
  SLA_HOURS,
  hoursUntilDue,
  isOpenStatus,
  openDispute,
  overdueInfo,
  resolveDispute,
  resolveDueAt,
  startReview,
} from './disputes.rules';

/**
 * FR-TRUST-001: khiếu nại có cam kết thời gian xử lý.
 *
 * Ba luật được kiểm kỹ vì đây là chỗ dễ làm sai nhất:
 * - `BR-TRUST-007`: hạn 48 giờ, quá hạn thì BÁO ĐỘNG chứ không tự đóng.
 * - `BR-TRUST-008`: kết luận bắt buộc có lý do VÀ căn cứ.
 * - `BR-TRUST-009`: không xoá, chỉ đóng; mọi chuyển trạng thái có nhật ký.
 */
describe('disputes.rules (FR-TRUST-001)', () => {
  const user = { id: 'user1', role: 'RENTER' };
  const admin = { id: 'admin1', role: 'ADMIN' };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      room: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'room1', ownerId: 'owner1' }),
      },
      dispute: {
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'dispute1', ...data }),
          ),
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'dispute1', ...data }),
          ),
      },
      ...overrides,
    } as unknown as PrismaService;
  }

  const validInput = {
    roomId: 'room1',
    againstUserId: 'owner1',
    category: 'DEPOSIT_NOT_RETURNED' as const,
    description:
      'Tôi trả phòng ngày 20/11 nhưng đến nay chưa nhận lại tiền cọc 7.000.000đ.',
    evidenceUrls: ['https://res.cloudinary.com/x/bien-ban.jpg'],
  };

  describe('hạn xử lý', () => {
    // REQ: BR-TRUST-007 (48 giờ)
    it('AC-DISPUTE-001: hạn = lúc mở + 48 giờ', () => {
      const opened = new Date('2026-12-01T08:00:00.000Z');
      const due = resolveDueAt(opened);

      expect(due.toISOString()).toBe('2026-12-03T08:00:00.000Z');
      expect(SLA_HOURS).toBe(48);
    });

    it('đếm giờ còn lại, âm nghĩa là quá hạn', () => {
      const due = new Date('2026-12-03T08:00:00.000Z');

      expect(hoursUntilDue(due, new Date('2026-12-03T08:00:00.000Z'))).toBe(0);
      expect(hoursUntilDue(due, new Date('2026-12-02T08:00:00.000Z'))).toBe(24);
      expect(hoursUntilDue(due, new Date('2026-12-04T08:00:00.000Z'))).toBe(
        -24,
      );
    });

    it('chỉ trạng thái còn mở mới tính quá hạn', () => {
      expect(isOpenStatus('OPEN')).toBe(true);
      expect(isOpenStatus('IN_REVIEW')).toBe(true);
      expect(isOpenStatus('RESOLVED')).toBe(false);
      expect(isOpenStatus('DISMISSED')).toBe(false);
    });

    // REQ: BR-TRUST-007 (quá hạn thì báo động, KHÔNG tự đóng)
    it('AC-DISPUTE-002: quá hạn thì đánh cờ, không đổi trạng thái', () => {
      const dispute = {
        status: 'OPEN' as const,
        dueAt: new Date('2026-12-01T00:00:00.000Z'),
      };
      const info = overdueInfo(dispute, new Date('2026-12-05T00:00:00.000Z'));

      expect(info.overdue).toBe(true);
      expect(info.hoursUntilDue).toBeLessThan(0);
      // Hàm không sửa gì trên dispute — máy không tự đóng
      expect(dispute.status).toBe('OPEN');
    });

    it('đã đóng rồi thì không tính quá hạn dù đóng muộn', () => {
      const info = overdueInfo(
        {
          status: 'RESOLVED',
          dueAt: new Date('2026-12-01T00:00:00.000Z'),
        },
        new Date('2026-12-10T00:00:00.000Z'),
      );

      expect(info.overdue).toBe(false);
    });

    it('còn trong hạn thì không đánh cờ', () => {
      const info = overdueInfo(
        {
          status: 'IN_REVIEW',
          dueAt: new Date('2026-12-03T00:00:00.000Z'),
        },
        new Date('2026-12-02T00:00:00.000Z'),
      );

      expect(info.overdue).toBe(false);
      expect(info.hoursUntilDue).toBe(24);
    });
  });

  describe('openDispute', () => {
    it('AC-DISPUTE-003: mở khiếu nại gán hạn 48 giờ và ghi nhật ký đầu', async () => {
      const prisma = makePrisma();

      await openDispute(prisma, user, validInput);

      const create = (prisma.dispute.create as jest.Mock).mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(create.data.status).toBe('OPEN');
      expect(create.data.dueAt).toBeInstanceOf(Date);
      // Nhật ký đầu tiên: không có trạng thái cũ → OPEN
      expect(create.data.events).toEqual({
        create: expect.objectContaining({
          actorId: 'user1',
          fromStatus: null,
          toStatus: 'OPEN',
        }) as unknown,
      });
    });

    // REQ: BR-TRUST-008 (phải có bằng chứng)
    it('AC-DISPUTE-004: khiếu nại không kèm bằng chứng bị từ chối', async () => {
      const prisma = makePrisma();

      await expect(
        openDispute(prisma, user, { ...validInput, evidenceUrls: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
      const created = (prisma as unknown as { dispute: { create: jest.Mock } })
        .dispute.create;
      expect(created).not.toHaveBeenCalled();
    });

    it('không tự khiếu nại chính mình', async () => {
      const prisma = makePrisma();

      await expect(
        openDispute(prisma, user, { ...validInput, againstUserId: 'user1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('chưa đăng nhập thì không mở được', async () => {
      const prisma = makePrisma();

      await expect(
        openDispute(prisma, { id: undefined }, validInput),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('phòng không tồn tại thì NotFound', async () => {
      const prisma = makePrisma({
        room: { findUnique: jest.fn().mockResolvedValue(null) },
      });

      await expect(
        openDispute(prisma, user, validInput),
      ).rejects.toBeInstanceOf(Error);
    });
  });

  describe('startReview', () => {
    it('AC-DISPUTE-005: admin nhận xử lý thì chuyển IN_REVIEW có nhật ký', async () => {
      const prisma = makePrisma({
        dispute: {
          findUnique: jest.fn().mockResolvedValue({ id: 'd1', status: 'OPEN' }),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'd1', ...data }),
            ),
        },
      });

      await startReview(prisma, 'd1', admin);

      const update = (prisma.dispute.update as jest.Mock).mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(update.data.status).toBe('IN_REVIEW');
      expect(update.data.events).toEqual({
        create: expect.objectContaining({
          fromStatus: 'OPEN',
          toStatus: 'IN_REVIEW',
        }) as unknown,
      });
    });

    it('không gia hạn hạn xử lý khi nhận việc muộn', async () => {
      const prisma = makePrisma({
        dispute: {
          findUnique: jest.fn().mockResolvedValue({ id: 'd1', status: 'OPEN' }),
          update: jest.fn().mockResolvedValue({ id: 'd1' }),
        },
      });

      await startReview(prisma, 'd1', admin);

      const update = (prisma.dispute.update as jest.Mock).mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      // Không được đụng tới dueAt — cam kết đã hứa với người dùng
      expect(update.data).not.toHaveProperty('dueAt');
    });

    it('người không phải admin không nhận xử lý được', async () => {
      const prisma = makePrisma();

      await expect(startReview(prisma, 'd1', user)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('khiếu nại đã đóng thì không nhận lại được', async () => {
      const prisma = makePrisma({
        dispute: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'd1', status: 'RESOLVED' }),
        },
      });

      await expect(startReview(prisma, 'd1', admin)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('resolveDispute', () => {
    function prismaWithOpen() {
      return makePrisma({
        dispute: {
          findUnique: jest.fn().mockResolvedValue({ id: 'd1', status: 'OPEN' }),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'd1', ...data }),
            ),
        },
      });
    }

    const valid = {
      outcome: 'RESOLVED' as const,
      resolution:
        'Chủ phòng hoàn trả 5.000.000đ sau khi trừ 2.000.000đ sửa điều hoà.',
      basis: 'Biên bản trả phòng ký hai bên và ảnh điều hoà hỏng ngày 18/11.',
    };

    it('AC-DISPUTE-006: đóng khiếu nại có kết luận và căn cứ', async () => {
      const prisma = prismaWithOpen();

      await resolveDispute(prisma, 'd1', admin, valid);

      const update = (prisma.dispute.update as jest.Mock).mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(update.data.status).toBe('RESOLVED');
      expect(update.data.resolvedById).toBe('admin1');
      expect(update.data.resolvedAt).toBeInstanceOf(Date);
      expect(update.data.events).toEqual({
        create: expect.objectContaining({
          fromStatus: 'OPEN',
          toStatus: 'RESOLVED',
        }) as unknown,
      });
    });

    // REQ: BR-TRUST-008 (kết luận bắt buộc có lý do VÀ căn cứ)
    it('AC-DISPUTE-007: kết luận quá ngắn bị từ chối', async () => {
      const prisma = prismaWithOpen();

      await expect(
        resolveDispute(prisma, 'd1', admin, {
          ...valid,
          resolution: 'Không đồng ý',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      const updated = (prisma as unknown as { dispute: { update: jest.Mock } })
        .dispute.update;
      expect(updated).not.toHaveBeenCalled();
    });

    it('thiếu căn cứ bị từ chối — kết luận suông không đủ', async () => {
      const prisma = prismaWithOpen();

      await expect(
        resolveDispute(prisma, 'd1', admin, { ...valid, basis: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('căn cứ đúng độ dài tối thiểu thì được chấp nhận', async () => {
      const prisma = prismaWithOpen();
      const exact = 'a'.repeat(MIN_RESOLUTION_LENGTH);

      await expect(
        resolveDispute(prisma, 'd1', admin, {
          ...valid,
          resolution: exact,
          basis: exact,
        }),
      ).resolves.toBeDefined();
    });

    it('người không phải admin không đóng được', async () => {
      const prisma = prismaWithOpen();

      await expect(
        resolveDispute(prisma, 'd1', user, valid),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('đóng khiếu nại đã đóng rồi thì bị từ chối', async () => {
      const prisma = makePrisma({
        dispute: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'd1', status: 'DISMISSED' }),
        },
      });

      await expect(
        resolveDispute(prisma, 'd1', admin, valid),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
