import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from './mail.service';
import {
  MAX_VERIFICATION_ATTEMPTS,
  VERIFICATION_TTL_MINUTES,
  VerificationService,
} from './verification.service';

/**
 * ENG-039: xác minh danh tính để mở hạn mức đăng tin.
 *
 * Vì sao cần: `BR-ROOM-012` cho tài khoản đã xác minh đăng 10 tin, chưa xác minh
 * 3 tin — nhưng trước đây **không có đường nào** bật `users.isVerified`, nên hạn
 * mức 10 không ai chạm tới được.
 *
 * Trọng tâm kiểm: mã được **băm** (không lưu thô), đếm số lần thử, hết hạn,
 * xin mã mới thì mã cũ chết, và xác minh thành công thì bật cờ.
 */
describe('VerificationService (ENG-039)', () => {
  let service: VerificationService;
  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    verificationCode: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let mail: { sendVerificationCode: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user1',
          email: 'nguoidung@example.com',
          isVerified: false,
        }),
        update: jest.fn().mockResolvedValue({ id: 'user1', isVerified: true }),
      },
      verificationCode: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'code1' }),
        update: jest.fn().mockResolvedValue({ id: 'code1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      // $transaction nhận mảng promise; trả nguyên mảng kết quả
      $transaction: jest
        .fn()
        .mockImplementation((ops: unknown[]) =>
          Promise.all(ops as Promise<unknown>[]),
        ),
    };
    mail = { sendVerificationCode: jest.fn().mockResolvedValue(undefined) };

    service = new VerificationService(
      prisma as unknown as PrismaService,
      mail as unknown as MailService,
    );
  });

  describe('requestVerification', () => {
    it('AC-VERIFY-001: sinh mã 6 số và gửi tới email, KHÔNG lưu mã thô', async () => {
      await service.requestVerification('user1');

      expect(mail.sendVerificationCode).toHaveBeenCalledWith(
        'nguoidung@example.com',
        expect.stringMatching(/^\d{6}$/) as unknown,
      );

      const created = prisma.verificationCode.create.mock.calls[0][0] as {
        data: { codeHash: string; expiresAt: Date; purpose: string };
      };
      // Băm chứ không lưu thô (cùng nguyên tắc API-009)
      expect(created.data.codeHash).not.toMatch(/^\d{6}$/);
      expect(created.data.codeHash.length).toBeGreaterThan(20);
      expect(created.data.purpose).toBe('ACCOUNT_VERIFICATION');
    });

    it('mã lưu dạng băm khớp với mã đã gửi trong email', async () => {
      await service.requestVerification('user1');

      const sentCode = mail.sendVerificationCode.mock.calls[0][1] as string;
      const created = prisma.verificationCode.create.mock.calls[0][0] as {
        data: { codeHash: string };
      };

      // Mã gửi đi phải khớp với bản băm đã lưu
      await expect(
        bcrypt.compare(sentCode, created.data.codeHash),
      ).resolves.toBe(true);
    });

    it('mã có hiệu lực đúng số phút quy định', async () => {
      const before = Date.now();
      await service.requestVerification('user1');

      const created = prisma.verificationCode.create.mock.calls[0][0] as {
        data: { expiresAt: Date };
      };
      const minutes = (created.data.expiresAt.getTime() - before) / 60000;

      expect(minutes).toBeGreaterThan(VERIFICATION_TTL_MINUTES - 1);
      expect(minutes).toBeLessThanOrEqual(VERIFICATION_TTL_MINUTES + 0.1);
    });

    it('AC-VERIFY-002: xin mã mới thì mã cũ bị đóng lại', async () => {
      await service.requestVerification('user1');

      expect(prisma.verificationCode.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'user1',
          purpose: 'ACCOUNT_VERIFICATION',
          usedAt: null,
        },
        data: { usedAt: expect.any(Date) as unknown },
      });
    });

    it('tài khoản đã xác minh thì không gửi mã nữa', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        email: 'x@example.com',
        isVerified: true,
      });

      await expect(service.requestVerification('user1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mail.sendVerificationCode).not.toHaveBeenCalled();
    });

    it('gửi mail lỗi thì báo cho người dùng, không nuốt', async () => {
      mail.sendVerificationCode.mockRejectedValue(new Error('SMTP sập'));

      await expect(service.requestVerification('user1')).rejects.toThrow(
        /Không gửi được email/i,
      );
    });

    it('che email khi trả ra ngoài', async () => {
      const result = await service.requestVerification('user1');

      expect(result.message).not.toContain('nguoidung@example.com');
      expect(result.message).toContain('@example.com');
    });

    it('user không tồn tại thì NotFound', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.requestVerification('khong-co'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('confirmVerification', () => {
    /** Dựng một bản ghi mã còn hiệu lực với mã cho trước. */
    async function codeRecord(
      code: string,
      overrides: Record<string, unknown> = {},
    ) {
      return {
        id: 'code1',
        codeHash: await bcrypt.hash(code, 4),
        attempts: 0,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        usedAt: null,
        ...overrides,
      };
    }

    it('AC-VERIFY-003: nhập đúng mã thì bật isVerified trong giao dịch', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(
        await codeRecord('123456'),
      );

      const result = await service.confirmVerification('user1', '123456');

      expect(result.isVerified).toBe(true);
      expect(prisma.$transaction).toHaveBeenCalled();
      // Cả hai thao tác nằm trong cùng transaction: đóng mã + bật cờ
      expect(prisma.verificationCode.update).toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user1' },
        data: { isVerified: true },
      });
    });

    it('AC-VERIFY-004: nhập sai thì tăng số lần thử, không bật cờ', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(
        await codeRecord('123456'),
      );

      await expect(
        service.confirmVerification('user1', '000000'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.verificationCode.update).toHaveBeenCalledWith({
        where: { id: 'code1' },
        data: { attempts: { increment: 1 } },
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('câu báo lỗi cho biết còn bao nhiêu lần thử', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(
        await codeRecord('123456', { attempts: 2 }),
      );

      await expect(
        service.confirmVerification('user1', '000000'),
      ).rejects.toThrow(/còn 2 lần thử/);
    });

    it('AC-VERIFY-005: quá số lần thử thì vô hiệu mã', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(
        await codeRecord('123456', { attempts: MAX_VERIFICATION_ATTEMPTS }),
      );

      await expect(
        service.confirmVerification('user1', '123456'),
      ).rejects.toThrow(/quá số lần cho phép/i);

      // Vô hiệu mã cũ, buộc xin mã mới — không cho dò tiếp
      expect(prisma.verificationCode.update).toHaveBeenCalledWith({
        where: { id: 'code1' },
        data: { usedAt: expect.any(Date) as unknown },
      });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('mã hết hạn thì từ chối', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(
        await codeRecord('123456', { expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        service.confirmVerification('user1', '123456'),
      ).rejects.toThrow(/hết hạn/i);
    });

    it('chưa xin mã thì báo phải xin trước', async () => {
      prisma.verificationCode.findFirst.mockResolvedValue(null);

      await expect(
        service.confirmVerification('user1', '123456'),
      ).rejects.toThrow(/Yêu cầu gửi mã trước|Chưa có mã/i);
    });
  });

  describe('getStatus', () => {
    it('chưa xác minh thì hạn mức 3', async () => {
      const result = await service.getStatus('user1');

      expect(result.isVerified).toBe(false);
      expect(result.limit).toBe(3);
    });

    it('đã xác minh thì hạn mức 10 — khớp BR-ROOM-012', async () => {
      prisma.user.findUnique.mockResolvedValue({
        isVerified: true,
        email: 'a@example.com',
      });

      const result = await service.getStatus('user1');

      expect(result.isVerified).toBe(true);
      expect(result.limit).toBe(10);
    });

    it('che email', async () => {
      const result = await service.getStatus('user1');

      expect(result.email).toMatch(/^n\*+@example\.com$/);
    });
  });
});
