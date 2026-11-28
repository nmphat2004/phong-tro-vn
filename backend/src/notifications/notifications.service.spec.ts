import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from './notifications.service';

/**
 * ENG-003: phủ unit test cho `NotificationsService` — đếm chưa đọc bỏ qua
 * `NEW_MESSAGE`, đánh dấu đã đọc có giới hạn theo `userId`.
 */
describe('NotificationsService (ENG-003)', () => {
  let service: NotificationsService;
  let prisma: {
    notification: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      updateMany: jest.Mock;
    };
    notificationPreference: { upsert: jest.Mock; update: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'n1' }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      notificationPreference: {
        upsert: jest.fn().mockResolvedValue({ userId: 'user1' }),
        update: jest.fn().mockResolvedValue({ userId: 'user1' }),
      },
    };
    service = new NotificationsService(prisma as unknown as PrismaService);
  });

  // REQ: BR-CHAT-007 (không đếm trùng thông báo tin nhắn)
  it('AC-NOTIF-001: đếm chưa đọc bỏ qua loại NEW_MESSAGE', async () => {
    prisma.notification.count.mockResolvedValue(4);

    const result = await service.getUnreadCount('user1');

    expect(result).toEqual({ unread: 4 });
    expect(prisma.notification.count).toHaveBeenCalledWith({
      where: {
        userId: 'user1',
        isRead: false,
        type: { not: 'NEW_MESSAGE' },
      },
    });
  });

  it('lấy thông báo của tôi sắp mới nhất trước, tối đa 30 dòng', async () => {
    await service.getMyNotifications('user1');

    expect(prisma.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'user1' },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  });

  // REQ: BR-DATA-004 (không đánh dấu đọc hộ người khác)
  it('AC-NOTIF-002: đánh dấu một thông báo luôn kèm điều kiện userId', async () => {
    await service.markRead('user1', 'n1');

    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'n1', userId: 'user1' },
      data: { isRead: true },
    });
  });

  it('đánh dấu tất cả đã đọc chỉ chạm dòng chưa đọc của chính mình', async () => {
    await service.markAllRead('user1');

    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user1', isRead: false },
      data: { isRead: true },
    });
  });

  it('tuỳ chọn thông báo dùng upsert để người dùng mới không lỗi 404', async () => {
    await service.getPreferences('user1');

    expect(prisma.notificationPreference.upsert).toHaveBeenCalledWith({
      where: { userId: 'user1' },
      update: {},
      create: { userId: 'user1' },
    });
    expect(prisma.notificationPreference.update).not.toHaveBeenCalled();
  });

  it('cập nhật tuỳ chọn chỉ ghi trường được gửi', async () => {
    await service.updatePreferences('user1', { priceAlert: false });

    expect(prisma.notificationPreference.update).toHaveBeenCalledWith({
      where: { userId: 'user1' },
      data: { priceAlert: false },
    });
  });
});
