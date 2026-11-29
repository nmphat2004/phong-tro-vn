import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from './notifications.service';

/**
 * Tuỳ chọn thông báo phải có **tác dụng thật**.
 *
 * Đây là lỗi đã phát hiện khi làm `ENG-027`: `NotificationPreference` có trong
 * CSDL và có API đổi, nhưng `create()` **không kiểm** — người dùng tắt thông báo
 * vẫn nhận đủ. Tuỳ chọn không có tác dụng là **lời hứa suông** với người dùng.
 */
/** Ép kiểu để tránh luật unbound-method khi truy cập mock. */
function notificationCreate(prisma: PrismaService): jest.Mock {
  return (prisma as unknown as { notification: { create: jest.Mock } })
    .notification.create;
}

describe('NotificationsService — tuỳ chọn chặn thông báo', () => {
  function makePrisma(preference: Record<string, boolean> | null) {
    return {
      notificationPreference: {
        findUnique: jest.fn().mockResolvedValue(preference),
      },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'n1' }),
      },
    } as unknown as PrismaService;
  }

  it('AC-NOTIF-001: người dùng TẮT priceAlert thì KHÔNG tạo thông báo giảm giá', async () => {
    const prisma = makePrisma({ priceAlert: false });
    const service = new NotificationsService(prisma);

    const result = await service.create({
      userId: 'u1',
      type: 'ROOM_PRICE_DROPPED',
      title: 'Giảm giá',
      content: 'Tin bạn lưu vừa giảm giá',
    });

    expect(result).toBeNull();
    expect(notificationCreate(prisma)).not.toHaveBeenCalled();
  });

  it('người dùng BẬT priceAlert thì tạo bình thường', async () => {
    const prisma = makePrisma({ priceAlert: true });
    const service = new NotificationsService(prisma);

    const result = await service.create({
      userId: 'u1',
      type: 'ROOM_PRICE_DROPPED',
      title: 'Giảm giá',
      content: 'Tin bạn lưu vừa giảm giá',
    });

    expect(result).not.toBeNull();
    expect(notificationCreate(prisma)).toHaveBeenCalled();
  });

  // Chưa ai đổi tuỳ chọn = dùng mặc định của schema (bật)
  it('AC-NOTIF-002: chưa có bản ghi tuỳ chọn thì dùng mặc định (bật)', async () => {
    const prisma = makePrisma(null);
    const service = new NotificationsService(prisma);

    await service.create({
      userId: 'u1',
      type: 'ROOM_PRICE_DROPPED',
      title: 'Giảm giá',
      content: 'Nội dung',
    });

    expect(notificationCreate(prisma)).toHaveBeenCalled();
  });

  it('tắt savedListing thì chặn thông báo tin đã lưu', async () => {
    const prisma = makePrisma({ savedListing: false });
    const service = new NotificationsService(prisma);

    const result = await service.create({
      userId: 'u1',
      type: 'SAVED_ROOM',
      title: 'Tin đã lưu',
      content: 'Nội dung',
    });

    expect(result).toBeNull();
  });

  it('tắt newMessage thì chặn thông báo tin nhắn', async () => {
    const prisma = makePrisma({ newMessage: false });
    const service = new NotificationsService(prisma);

    const result = await service.create({
      userId: 'u1',
      type: 'NEW_MESSAGE',
      title: 'Tin nhắn mới',
      content: 'Nội dung',
    });

    expect(result).toBeNull();
  });

  // Thông báo hệ thống về gian lận KHÔNG được để người dùng tắt — đó là việc
  // của toà án nội bộ, không phải tiếp thị
  it('AC-NOTIF-003: thông báo gian lận KHÔNG bị tuỳ chọn chặn', async () => {
    const prisma = makePrisma({
      priceAlert: false,
      savedListing: false,
      newMessage: false,
      newReview: false,
    });
    const service = new NotificationsService(prisma);

    const result = await service.create({
      userId: 'u1',
      type: 'ROOM_HIDDEN_FRAUD',
      title: 'Tin bị ẩn',
      content: 'Tin của bạn bị ẩn do vi phạm',
    });

    expect(result).not.toBeNull();
    expect(notificationCreate(prisma)).toHaveBeenCalled();
  });
});
