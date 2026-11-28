import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { NotificationsService } from 'src/notifications/notifications.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { UserService } from './users.service';

jest.mock('bcryptjs');

/**
 * ENG-003: phủ unit test cho `UserService` — đổi mật khẩu, chặn tự nâng quyền,
 * lưu phòng và thông báo cho chủ phòng.
 */
describe('UserService (ENG-003)', () => {
  let service: UserService;
  let prisma: {
    user: { findFirst: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    room: { findUnique: jest.Mock };
    savedRoom: {
      upsert: jest.Mock;
      deleteMany: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
    };
  };
  let notifications: { create: jest.Mock };

  const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'user1' }),
      },
      room: { findUnique: jest.fn() },
      savedRoom: {
        upsert: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    notifications = { create: jest.fn().mockResolvedValue({}) };
    service = new UserService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
    );
    jest.clearAllMocks();
    prisma.user.update.mockResolvedValue({ id: 'user1' });
  });

  describe('update', () => {
    // REQ: BR-AUTH-005 (người dùng không tự nâng mình lên ADMIN)
    it('AC-USER-001: từ chối đổi role sang ADMIN', async () => {
      await expect(
        service.update('user1', { role: 'ADMIN' as unknown as 'RENTER' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('cho phép đổi sang LANDLORD', async () => {
      await service.update('user1', { role: 'LANDLORD' });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user1' },
          data: { role: 'LANDLORD' },
        }),
      );
    });
  });

  describe('changePassword', () => {
    // REQ: BR-AUTH-006 (đổi mật khẩu phải biết mật khẩu hiện tại)
    it('AC-USER-002: sai mật khẩu hiện tại thì Unauthorized', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        passwordHash: 'hash-cu',
      });
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.changePassword('user1', {
          currentPassword: 'sai',
          newPassword: 'moi12345',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('mật khẩu mới trùng mật khẩu cũ thì BadRequest', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        passwordHash: 'hash-cu',
      });
      bcryptMock.compare.mockResolvedValue(true as never);

      await expect(
        service.changePassword('user1', {
          currentPassword: 'cu12345',
          newPassword: 'cu12345',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('tài khoản Google chưa có mật khẩu thì Unauthorized', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        passwordHash: null,
      });

      await expect(
        service.changePassword('user1', {
          currentPassword: 'bat-ky',
          newPassword: 'moi12345',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('saveRoom', () => {
    it('phòng không tồn tại thì BadRequest', async () => {
      prisma.room.findUnique.mockResolvedValue(null);

      await expect(service.saveRoom('user1', 'missing')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    // REQ: BR-ROOM-009 (không thông báo cho chính mình)
    it('tự lưu phòng của mình thì không gửi thông báo', async () => {
      prisma.room.findUnique.mockResolvedValue({
        id: 'room1',
        title: 'Phòng A',
        ownerId: 'user1',
      });

      await service.saveRoom('user1', 'room1');

      expect(prisma.savedRoom.upsert).toHaveBeenCalled();
      expect(notifications.create).not.toHaveBeenCalled();
    });

    it('lưu phòng người khác thì thông báo cho chủ phòng', async () => {
      prisma.room.findUnique.mockResolvedValue({
        id: 'room1',
        title: 'Phòng A',
        ownerId: 'owner1',
      });

      await service.saveRoom('user1', 'room1');

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'owner1', type: 'SAVED_ROOM' }),
      );
    });
  });

  describe('isRoomSaved', () => {
    it('chưa lưu thì saved false', async () => {
      prisma.savedRoom.findUnique.mockResolvedValue(null);

      await expect(service.isRoomSaved('user1', 'room1')).resolves.toEqual({
        saved: false,
      });
    });

    it('đã lưu thì saved true', async () => {
      prisma.savedRoom.findUnique.mockResolvedValue({ userId: 'user1' });

      await expect(service.isRoomSaved('user1', 'room1')).resolves.toEqual({
        saved: true,
      });
    });
  });
});
