import { PrismaService } from 'src/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';

/**
 * Loại thông báo nào bị chặn bởi tuỳ chọn nào của người dùng.
 *
 * Trước đây `NotificationPreference` có trong CSDL và có API đổi, nhưng
 * `create()` **không kiểm** — người dùng tắt thông báo vẫn nhận, tức là tuỳ
 * chọn đó là giả. Đây là bảng ánh xạ duy nhất, để thêm loại mới thì phải nghĩ
 * xem nó thuộc tuỳ chọn nào.
 */
const PREFERENCE_BY_TYPE: Partial<
  Record<
    NotificationType,
    'newMessage' | 'savedListing' | 'newReview' | 'priceAlert'
  >
> = {
  NEW_MESSAGE: 'newMessage',
  SAVED_ROOM: 'savedListing',
  NEW_REVIEW: 'newReview',
  ROOM_PRICE_DROPPED: 'priceAlert',
};

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    userId: string;
    type: NotificationType;
    title: string;
    content: string;
    link?: string;
  }) {
    // REQ: người dùng tắt loại thông báo này thì KHÔNG tạo (tuỳ chọn phải có tác
    // dụng thật, nếu không thì nó là lời hứa suông).
    const preferenceKey = PREFERENCE_BY_TYPE[data.type];
    if (preferenceKey) {
      const preference = await this.prisma.notificationPreference.findUnique({
        where: { userId: data.userId },
        select: { [preferenceKey]: true },
      });
      // Chưa có bản ghi tuỳ chọn = dùng mặc định (bật) như schema
      if (preference && preference[preferenceKey] === false) {
        return null;
      }
    }

    return this.prisma.notification.create({ data });
  }

  async getMyNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async getUnreadCount(userId: string) {
    const unread = await this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
        type: { not: NotificationType.NEW_MESSAGE },
      },
    });
    return { unread };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    dto: {
      newMessage?: boolean;
      savedListing?: boolean;
      newReview?: boolean;
      priceAlert?: boolean;
    },
  ) {
    return this.prisma.notificationPreference.update({
      where: { userId },
      data: dto,
    });
  }
}
