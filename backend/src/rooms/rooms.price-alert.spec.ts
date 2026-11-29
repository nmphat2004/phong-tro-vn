import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  MIN_PRICE_DROP_PERCENT,
  dropAmount,
  isMeaningfulDrop,
  notifyPriceDrop,
} from './rooms.price-alert';

/**
 * FR-MONEY-002: cảnh báo giảm giá cho người đã lưu tin.
 *
 * **Bài toán:** người đang tìm phòng phải mở lại trang mỗi ngày để xem chủ có hạ
 * giá không — không ai làm vậy. Nên giá giảm mà không ai biết.
 *
 * Trọng tâm: ngưỡng nhiễu 1% (báo những thay đổi vụn sẽ làm người ta tắt thông
 * báo, rồi bỏ lỡ lần giảm thật) và **tuỳ chọn `priceAlert` phải có tác dụng**.
 */
describe('rooms.price-alert (FR-MONEY-002)', () => {
  describe('isMeaningfulDrop', () => {
    it('AC-PRICE-010: giảm 10% là đáng báo', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('3150000.00'),
        ),
      ).toBe(true);
    });

    it('giảm đúng 1% là đáng báo (ngưỡng tính là đủ)', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('3465000.00'),
        ),
      ).toBe(true);
    });

    // Báo thay đổi vụn làm người ta tắt thông báo
    it('AC-PRICE-011: giảm dưới 1% KHÔNG báo', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('3499000.00'),
        ),
      ).toBe(false);
    });

    it('giá không đổi thì không báo', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('3500000.00'),
        ),
      ).toBe(false);
    });

    it('giá TĂNG thì không báo', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('4000000.00'),
        ),
      ).toBe(false);
    });

    it('giá cũ bằng 0 thì không chia cho 0', () => {
      expect(
        isMeaningfulDrop(
          new Prisma.Decimal('0.00'),
          new Prisma.Decimal('0.00'),
        ),
      ).toBe(false);
    });

    it('ngưỡng là 1%', () => {
      expect(MIN_PRICE_DROP_PERCENT).toBe(1);
    });
  });

  describe('dropAmount', () => {
    it('tính đúng số tiền giảm', () => {
      expect(
        dropAmount(
          new Prisma.Decimal('3500000.00'),
          new Prisma.Decimal('3150000.00'),
        ).toFixed(2),
      ).toBe('350000.00');
    });
  });

  describe('notifyPriceDrop', () => {
    function makePrisma(savedUserIds: string[]) {
      return {
        savedRoom: {
          findMany: jest
            .fn()
            .mockResolvedValue(savedUserIds.map((userId) => ({ userId }))),
        },
      } as unknown as PrismaService;
    }

    function makeNotifications() {
      return {
        create: jest.fn().mockResolvedValue({ id: 'n1' }),
      } as unknown as NotificationsService & { create: jest.Mock };
    }

    const logger = { warn: jest.fn() };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('AC-PRICE-012: báo cho MỌI người đã lưu tin', async () => {
      const prisma = makePrisma(['u1', 'u2', 'u3']);
      const notifications = makeNotifications();

      await notifyPriceDrop(prisma, notifications, logger, {
        roomId: 'room1',
        roomTitle: 'Phòng Quận 1',
        oldPrice: new Prisma.Decimal('3500000.00'),
        newPrice: new Prisma.Decimal('3150000.00'),
      });

      expect(notifications.create).toHaveBeenCalledTimes(3);
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          type: 'ROOM_PRICE_DROPPED',
          link: '/rooms/room1',
        }) as unknown,
      );
    });

    it('nội dung nói rõ số tiền giảm, không chỉ nói "đã giảm"', async () => {
      const prisma = makePrisma(['u1']);
      const notifications = makeNotifications();

      await notifyPriceDrop(prisma, notifications, logger, {
        roomId: 'room1',
        roomTitle: 'Phòng Quận 1',
        oldPrice: new Prisma.Decimal('3500000.00'),
        newPrice: new Prisma.Decimal('3150000.00'),
      });

      const content = (
        notifications.create.mock.calls[0][0] as {
          content: string;
        }
      ).content;
      expect(content).toContain('350.000');
      expect(content).toContain('Phòng Quận 1');
    });

    it('không ai lưu tin thì không làm gì', async () => {
      const prisma = makePrisma([]);
      const notifications = makeNotifications();

      await notifyPriceDrop(prisma, notifications, logger, {
        roomId: 'room1',
        roomTitle: 'Phòng',
        oldPrice: new Prisma.Decimal('3500000.00'),
        newPrice: new Prisma.Decimal('1000000.00'),
      });

      expect(notifications.create).not.toHaveBeenCalled();
    });

    it('giảm dưới ngưỡng thì không hỏi cả danh sách người lưu', async () => {
      const prisma = makePrisma(['u1']);
      const notifications = makeNotifications();

      await notifyPriceDrop(prisma, notifications, logger, {
        roomId: 'room1',
        roomTitle: 'Phòng',
        oldPrice: new Prisma.Decimal('3500000.00'),
        newPrice: new Prisma.Decimal('3499000.00'),
      });

      expect(
        (prisma as unknown as { savedRoom: { findMany: jest.Mock } }).savedRoom
          .findMany,
      ).not.toHaveBeenCalled();
      expect(notifications.create).not.toHaveBeenCalled();
    });

    // Một người lỗi không được làm hỏng việc báo cho người khác
    it('AC-PRICE-013: một người báo lỗi thì những người khác vẫn được báo', async () => {
      const prisma = makePrisma(['u1', 'u2']);
      const notifications = makeNotifications();
      notifications.create
        .mockRejectedValueOnce(new Error('SMTP sập'))
        .mockResolvedValueOnce({ id: 'n2' });

      await expect(
        notifyPriceDrop(prisma, notifications, logger, {
          roomId: 'room1',
          roomTitle: 'Phòng',
          oldPrice: new Prisma.Decimal('3500000.00'),
          newPrice: new Prisma.Decimal('3150000.00'),
        }),
      ).resolves.toBeUndefined();

      // Người thứ hai vẫn được báo
      expect(notifications.create).toHaveBeenCalledTimes(2);
      // Và lỗi có vết
      expect(logger.warn).toHaveBeenCalled();
    });
  });
});
