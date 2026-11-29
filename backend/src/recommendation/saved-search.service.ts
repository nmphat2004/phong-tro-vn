import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  MAX_SAVED_SEARCHES,
  assertSearchName,
  buildNotificationContent,
  canNotifyNow,
  filtersToWhere,
  isUsefulFilter,
  sanitizeFilters,
} from './saved-search';

/**
 * Lưu và chạy cảnh báo bộ lọc tìm kiếm (`FR-REC-008`).
 *
 * `BR-REC-003`: tối đa một thông báo/ngày/bộ lọc, **gộp** nhiều phòng.
 * `BR-REC-004`: chỉ báo tin `AVAILABLE`.
 * Tuỳ chọn `NotificationPreference.savedListing` do `NotificationsService` chặn —
 * không lọc lại ở đây để luật tuỳ chọn chỉ nằm một chỗ.
 */
@Injectable()
export class SavedSearchService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  /** Tạo bộ lọc mới (`POST /saved-searches`). */
  async create(
    userId: string,
    input: { name: string; filters: Record<string, unknown> },
  ) {
    const name = assertSearchName(input.name);
    const filters = sanitizeFilters(input.filters ?? {});

    if (!isUsefulFilter(filters)) {
      // Bộ lọc rỗng thì "khớp" với mọi tin — cảnh báo sẽ bắn mọi ngày
      throw new BadRequestException(
        'Bộ lọc trống sẽ khớp với mọi tin. Hãy thêm ít nhất một điều kiện.',
      );
    }

    const existing = await this.prisma.savedSearch.findMany({
      where: { userId },
      select: { id: true },
    });

    if (existing.length >= MAX_SAVED_SEARCHES) {
      throw new BadRequestException(
        `Chỉ lưu được tối đa ${MAX_SAVED_SEARCHES} bộ lọc. Hãy xoá bớt bộ lọc cũ.`,
      );
    }

    return this.prisma.savedSearch.create({
      data: {
        userId,
        name,
        filters: filters as Prisma.InputJsonValue,
      },
    });
  }

  /** Danh sách bộ lọc của tôi (`GET /saved-searches`). */
  async findMine(userId: string) {
    return this.prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Xoá bộ lọc của chính mình. */
  async remove(id: string, userId: string) {
    const search = await this.prisma.savedSearch.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!search) throw new NotFoundException('Saved search not found');
    if (search.userId !== userId) {
      throw new NotFoundException('Saved search not found');
    }

    await this.prisma.savedSearch.delete({ where: { id } });
    return { success: true };
  }

  /** Bật/tắt cảnh báo cho một bộ lọc. */
  async toggle(id: string, userId: string, enabled: boolean) {
    const search = await this.prisma.savedSearch.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (!search || search.userId !== userId) {
      throw new NotFoundException('Saved search not found');
    }

    return this.prisma.savedSearch.update({
      where: { id },
      data: { notifyEnabled: enabled },
    });
  }

  /**
   * Chạy cảnh báo cho mọi bộ lọc còn bật (job gọi).
   *
   * Trả số đã báo để job ghi log. Không ném lỗi cho từng bộ lọc — một bộ lọc hỏng
   * không được làm hỏng cả mẻ.
   */
  async runAlerts(): Promise<{ notified: number; skipped: number }> {
    const searches = await this.prisma.savedSearch.findMany({
      where: { notifyEnabled: true },
      take: 500,
    });

    let notified = 0;
    let skipped = 0;

    for (const search of searches) {
      // REQ: BR-REC-003 — tối đa một thông báo/ngày/bộ lọc
      if (!canNotifyNow(search.lastNotifiedAt)) {
        skipped += 1;
        continue;
      }

      const filters = (search.filters ?? {}) as Record<string, unknown>;
      const where = filtersToWhere(filters);

      // Chỉ tính tin đăng SAU lần thông báo trước → không báo lại tin cũ
      const newRooms = await this.prisma.room.findMany({
        where: {
          ...where,
          createdAt: search.lastNotifiedAt
            ? { gt: search.lastNotifiedAt }
            : { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        select: { id: true, title: true },
        take: 10,
      });

      if (newRooms.length === 0) {
        skipped += 1;
        continue;
      }

      const message = buildNotificationContent(search.name, newRooms.length);

      await this.notifications.create({
        userId: search.userId,
        type: 'SAVED_ROOM',
        title: message.title,
        content: message.content,
        link: '/rooms',
      });

      await this.prisma.savedSearch.update({
        where: { id: search.id },
        data: {
          lastNotifiedAt: new Date(),
          lastSeenRoomId: newRooms[0].id,
        },
      });
      notified += 1;
    }

    return { notified, skipped };
  }
}
