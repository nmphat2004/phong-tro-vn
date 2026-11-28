import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { NotificationsService } from 'src/notifications/notifications.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ChatService } from './chat.service';

/**
 * ENG-003: phủ unit test cho `ChatService` — điều kiện truy cập hội thoại,
 * chặn tự chat, đếm chưa đọc.
 */
describe('ChatService (ENG-003)', () => {
  let service: ChatService;
  let prisma: {
    room: { findUnique: jest.Mock };
    conversation: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
    };
    conversationRead: {
      createMany: jest.Mock;
      upsert: jest.Mock;
      findMany: jest.Mock;
    };
    message: {
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    notification: { count: jest.Mock };
  };
  let notifications: { create: jest.Mock };

  beforeEach(() => {
    prisma = {
      room: { findUnique: jest.fn() },
      conversation: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      conversationRead: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        upsert: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
      message: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      notification: { count: jest.fn().mockResolvedValue(0) },
    };
    notifications = { create: jest.fn().mockResolvedValue({}) };
    service = new ChatService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
    );
  });

  describe('getOrCreateConversation', () => {
    // REQ: BR-CHAT-001 (không tự chat với chính mình)
    it('AC-CHAT-001: chủ phòng tự chat phòng mình thì Forbidden', async () => {
      prisma.room.findUnique.mockResolvedValue({
        id: 'room1',
        ownerId: 'owner1',
      });

      await expect(
        service.getOrCreateConversation('owner1', { roomId: 'room1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.conversation.create).not.toHaveBeenCalled();
    });

    it('ném NotFound khi phòng không tồn tại', async () => {
      prisma.room.findUnique.mockResolvedValue(null);

      await expect(
        service.getOrCreateConversation('renter1', { roomId: 'missing' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // REQ: BR-CHAT-002 (mỗi cặp phòng–người thuê một hội thoại)
    it('AC-CHAT-002: gọi hai lần cùng phòng trả cùng hội thoại, không tạo thêm', async () => {
      prisma.room.findUnique.mockResolvedValue({
        id: 'room1',
        ownerId: 'owner1',
      });
      // API-006: chủ phòng nằm ở room.owner trong kết quả `include`
      const owner = { id: 'owner1', fullName: 'Chủ Trọ', avatarUrl: null };
      const existing = {
        id: 'conv1',
        room: {
          id: 'room1',
          title: 'Phòng 1',
          price: 3000000,
          images: [],
          owner,
        },
      };
      prisma.conversation.findUnique.mockResolvedValue(existing);

      const result = await service.getOrCreateConversation('renter1', {
        roomId: 'room1',
      });

      // Hình dạng API giữ nguyên: owner/ownerId ở cấp hội thoại
      expect(result.id).toBe('conv1');
      expect(result.owner).toEqual(owner);
      expect(result.ownerId).toBe('owner1');
      expect(result.room).not.toHaveProperty('owner');
      expect(prisma.conversation.create).not.toHaveBeenCalled();
    });

    it('tạo mới kèm hai dòng trạng thái đã đọc', async () => {
      prisma.room.findUnique.mockResolvedValue({
        id: 'room1',
        ownerId: 'owner1',
      });
      prisma.conversation.findUnique.mockResolvedValue(null);
      prisma.conversation.create.mockResolvedValue({
        id: 'conv1',
        room: {
          id: 'room1',
          title: 'Phòng 1',
          price: 3000000,
          images: [],
          owner: { id: 'owner1', fullName: 'Chủ Trọ', avatarUrl: null },
        },
      });

      await service.getOrCreateConversation('renter1', { roomId: 'room1' });

      expect(prisma.conversationRead.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            { conversationId: 'conv1', userId: 'renter1' },
            { conversationId: 'conv1', userId: 'owner1' },
          ],
        }),
      );
    });
  });

  describe('canAccessConversation', () => {
    // REQ: BR-CHAT-003 (chỉ hai bên của hội thoại được đọc)
    it('AC-CHAT-003: người ngoài hội thoại nhận false', async () => {
      // API-006: chủ phòng nằm ở room.ownerId, không phải cột của hội thoại
      prisma.conversation.findUnique.mockResolvedValue({
        renterId: 'renter1',
        room: { ownerId: 'owner1' },
      });

      await expect(
        service.canAccessConversation('conv1', 'stranger'),
      ).resolves.toBe(false);
    });

    it('chủ phòng và người thuê đều truy cập được', async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        renterId: 'renter1',
        room: { ownerId: 'owner1' },
      });

      await expect(
        service.canAccessConversation('conv1', 'owner1'),
      ).resolves.toBe(true);
      await expect(
        service.canAccessConversation('conv1', 'renter1'),
      ).resolves.toBe(true);
    });

    it('hội thoại không tồn tại trả false, không ném lỗi', async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);

      await expect(service.canAccessConversation('x', 'u')).resolves.toBe(
        false,
      );
    });
  });

  describe('saveMessage', () => {
    it('người ngoài gửi tin thì Forbidden', async () => {
      // API-006: chủ phòng lấy từ room.ownerId
      prisma.conversation.findUnique.mockResolvedValue({
        id: 'conv1',
        renterId: 'renter1',
        room: { ownerId: 'owner1' },
      });

      await expect(
        service.saveMessage('stranger', {
          conversationId: 'conv1',
          content: 'xin chào',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    // REQ: BR-CHAT-005 (thông báo cho người nhận, không phải người gửi)
    it('gửi thành công thì tạo thông báo cho người nhận', async () => {
      prisma.conversation.findUnique.mockResolvedValue({
        id: 'conv1',
        renterId: 'renter1',
        room: { ownerId: 'owner1' },
      });
      prisma.message.create.mockResolvedValue({
        id: 'msg1',
        content: 'phòng còn trống không',
        conversation: { id: 'conv1', renterId: 'renter1' },
      });

      await service.saveMessage('renter1', {
        conversationId: 'conv1',
        content: 'phòng còn trống không',
      });

      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'owner1', type: 'NEW_MESSAGE' }),
      );
    });
  });

  describe('getUnreadSummary', () => {
    // REQ: BR-CHAT-007 (không đếm trùng thông báo NEW_MESSAGE)
    it('cộng tin chưa đọc và thông báo khác NEW_MESSAGE', async () => {
      prisma.conversation.findMany.mockResolvedValue([{ id: 'conv1' }]);
      prisma.message.count.mockResolvedValue(3);
      prisma.notification.count.mockResolvedValue(2);

      const summary = await service.getUnreadSummary('user1');

      expect(summary).toEqual({
        chatUnreadCount: 3,
        notificationUnreadCount: 2,
        totalUnreadCount: 5,
      });
      expect(prisma.notification.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            type: { not: 'NEW_MESSAGE' },
          }) as unknown,
        }),
      );
    });

    it('không có hội thoại thì cả ba đếm bằng 0', async () => {
      prisma.conversation.findMany.mockResolvedValue([]);

      const summary = await service.getUnreadSummary('user1');

      expect(summary).toEqual({
        chatUnreadCount: 0,
        notificationUnreadCount: 0,
        totalUnreadCount: 0,
      });
    });
  });
});
