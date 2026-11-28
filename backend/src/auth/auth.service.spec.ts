import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { MailService } from './mail.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { UserService } from 'src/users/users.service';
import { AuthService } from './auth.service';

jest.mock('bcryptjs');
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: jest.fn(),
  })),
}));

/**
 * ENG-003: phủ unit test cho `AuthService` — đăng ký, đăng nhập (khoá tài
 * khoản, tài khoản Google), refresh token, quên/đặt lại mật khẩu.
 */
describe('AuthService (ENG-003)', () => {
  let service: AuthService;
  let userService: {
    findByEmail: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    updatePasswordHash: jest.Mock;
    findByGoogleId: jest.Mock;
    createGoogleUser: jest.Mock;
  };
  let prisma: {
    user: { findFirst: jest.Mock };
    passwordResetCode: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let mailService: { sendResetCode: jest.Mock };
  let jwtService: { sign: jest.Mock; verify: jest.Mock };
  let configService: { get: jest.Mock };

  const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

  const activeUser = {
    id: 'user1',
    fullName: 'Nguyễn Văn A',
    email: 'a@example.com',
    role: 'RENTER',
    passwordHash: 'hash-dung',
    isDeleted: false,
  };

  beforeEach(() => {
    userService = {
      findByEmail: jest.fn().mockResolvedValue(null),
      findById: jest.fn().mockResolvedValue(activeUser),
      create: jest.fn().mockResolvedValue({
        id: 'user1',
        email: 'a@example.com',
        role: 'RENTER',
      }),
      updatePasswordHash: jest.fn().mockResolvedValue({}),
      findByGoogleId: jest.fn(),
      createGoogleUser: jest.fn(),
    };
    prisma = {
      user: { findFirst: jest.fn() },
      passwordResetCode: {
        create: jest.fn().mockResolvedValue({ id: 'code1' }),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    mailService = { sendResetCode: jest.fn().mockResolvedValue(undefined) };
    jwtService = {
      sign: jest.fn().mockReturnValue('token-gia'),
      verify: jest.fn(),
    };
    configService = { get: jest.fn().mockReturnValue('secret') };

    service = new AuthService(
      userService as unknown as UserService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      prisma as unknown as PrismaService,
      mailService as unknown as MailService,
    );
  });

  describe('register', () => {
    // REQ: BR-AUTH-001 (email là duy nhất)
    it('AC-AUTH-001: email đã tồn tại thì Conflict', async () => {
      userService.findByEmail.mockResolvedValue(activeUser);

      await expect(
        service.register({
          fullName: 'Trùng',
          email: 'a@example.com',
          password: 'matkhau123',
        } as never),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(userService.create).not.toHaveBeenCalled();
    });

    it('đăng ký mới trả user kèm hai token', async () => {
      const result = await service.register({
        fullName: 'Nguyễn Văn A',
        email: 'a@example.com',
        password: 'matkhau123',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          user: expect.objectContaining({ id: 'user1' }) as unknown,
          accessToken: 'token-gia',
          refreshToken: 'token-gia',
        }),
      );
    });
  });

  describe('login', () => {
    it('email không tồn tại thì Unauthorized', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.login({ email: 'x@example.com', password: 'abc' } as never),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    // REQ: BR-AUTH-003 (tài khoản bị khoá không đăng nhập được)
    it('AC-AUTH-002: tài khoản bị khoá thì Unauthorized', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...activeUser,
        isDeleted: true,
      });

      await expect(
        service.login({ email: 'a@example.com', password: 'abc' } as never),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('tài khoản Google chưa có mật khẩu thì Unauthorized', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...activeUser,
        passwordHash: null,
      });

      await expect(
        service.login({ email: 'a@example.com', password: 'abc' } as never),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('sai mật khẩu thì Unauthorized', async () => {
      prisma.user.findFirst.mockResolvedValue(activeUser);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.login({ email: 'a@example.com', password: 'sai' } as never),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('thành công không trả `passwordHash` ra ngoài', async () => {
      prisma.user.findFirst.mockResolvedValue(activeUser);
      bcryptMock.compare.mockResolvedValue(true as never);

      const result = await service.login({
        email: 'a@example.com',
        password: 'dung',
      } as never);

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.accessToken).toBe('token-gia');
    });
  });

  describe('refreshToken', () => {
    it('token hỏng thì Unauthorized', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('bad token');
      });

      await expect(service.refreshToken('hong')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('token hợp lệ cấp lại hai token', async () => {
      jwtService.verify.mockReturnValue({ sub: 'user1' });

      const result = await service.refreshToken('dung');

      expect(result).toEqual({
        accessToken: 'token-gia',
        refreshToken: 'token-gia',
      });
    });
  });

  describe('forgotPassword', () => {
    // REQ: BR-DATA-002 (không tiết lộ email có tồn tại hay không)
    it('AC-AUTH-003: email không tồn tại vẫn trả thông điệp trung tính', async () => {
      userService.findByEmail.mockResolvedValue(null);

      const result = await service.forgotPassword({
        email: 'khong@example.com',
      } as never);

      expect(result.message).toContain('Nếu email tồn tại');
      expect(prisma.passwordResetCode.create).not.toHaveBeenCalled();
      expect(mailService.sendResetCode).not.toHaveBeenCalled();
    });

    it('email tồn tại thì vô hiệu mã cũ, lưu mã mới và gửi mail', async () => {
      userService.findByEmail.mockResolvedValue(activeUser);

      await service.forgotPassword({ email: 'a@example.com' } as never);

      expect(prisma.passwordResetCode.updateMany).toHaveBeenCalledWith({
        where: { email: 'a@example.com', used: false },
        data: { used: true },
      });
      expect(prisma.passwordResetCode.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: 'a@example.com' }) as unknown,
      });
      expect(mailService.sendResetCode).toHaveBeenCalledWith(
        'a@example.com',
        expect.stringMatching(/^\d{6}$/) as unknown as string,
      );
    });
  });

  describe('verifyResetCode', () => {
    // REQ: BR-AUTH-004 (mã hết hạn hoặc đã dùng bị từ chối)
    it('AC-AUTH-004: mã sai hoặc hết hạn thì BadRequest', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue(null);

      await expect(
        service.verifyResetCode({
          email: 'a@example.com',
          code: '000000',
        } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    // API-009: mã lưu dạng băm, so bằng bcrypt
    it('AC-AUTH-009: mã không khớp băm thì BadRequest và tăng attempts', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue({
        id: 'code1',
        codeHash: 'hash-dung',
        attempts: 0,
      });
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.verifyResetCode({
          email: 'a@example.com',
          code: '000000',
        } as never),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(bcryptMock.compare).toHaveBeenCalledWith('000000', 'hash-dung');
      expect(prisma.passwordResetCode.update).toHaveBeenCalledWith({
        where: { id: 'code1' },
        data: { attempts: { increment: 1 } },
      });
    });

    it('AC-AUTH-010: quá 5 lần sai thì vô hiệu mã, không so băm nữa', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue({
        id: 'code1',
        codeHash: 'hash-dung',
        attempts: 5,
      });
      const compareCallsBefore = bcryptMock.compare.mock.calls.length;

      await expect(
        service.verifyResetCode({
          email: 'a@example.com',
          code: '123456',
        } as never),
      ).rejects.toBeInstanceOf(BadRequestException);

      // Không gọi thêm lần `compare` nào: chặn trước khi so băm
      expect(bcryptMock.compare.mock.calls.length).toBe(compareCallsBefore);
      expect(prisma.passwordResetCode.update).toHaveBeenCalledWith({
        where: { id: 'code1' },
        data: { used: true },
      });
    });

    it('mã hợp lệ trả valid true và chỉ tìm mã chưa dùng còn hạn', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue({
        id: 'code1',
        codeHash: 'hash-dung',
        attempts: 0,
      });
      bcryptMock.compare.mockResolvedValue(true as never);

      const result = await service.verifyResetCode({
        email: 'a@example.com',
        code: '123456',
      } as never);

      expect(result).toEqual({ valid: true });
      expect(prisma.passwordResetCode.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            used: false,
            expiresAt: { gt: expect.any(Date) as unknown },
          }) as unknown,
        }),
      );
    });
  });

  describe('resetPassword', () => {
    it('mã sai thì BadRequest, không đổi mật khẩu', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue(null);

      await expect(
        service.resetPassword({
          email: 'a@example.com',
          code: '000000',
          newPassword: 'moi12345',
        } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(userService.updatePasswordHash).not.toHaveBeenCalled();
    });

    it('mã đúng thì đánh dấu đã dùng rồi mới đổi mật khẩu', async () => {
      prisma.passwordResetCode.findFirst.mockResolvedValue({
        id: 'code1',
        codeHash: 'hash-dung',
        attempts: 0,
      });
      bcryptMock.compare.mockResolvedValue(true as never);

      await service.resetPassword({
        email: 'a@example.com',
        code: '123456',
        newPassword: 'moi12345',
      } as never);

      expect(prisma.passwordResetCode.update).toHaveBeenCalledWith({
        where: { id: 'code1' },
        data: { used: true },
      });
      expect(userService.updatePasswordHash).toHaveBeenCalledWith(
        'a@example.com',
        'moi12345',
      );
    });
  });
});
