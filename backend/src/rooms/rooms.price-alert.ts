import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * Cảnh báo giảm giá cho người đã lưu tin (`FR-MONEY-002`).
 *
 * **Bài toán:** người đang tìm phòng phải mở lại trang mỗi ngày để xem chủ có hạ
 * giá không — không ai làm vậy. Nên giá giảm mà không ai biết.
 *
 * **Ngưỡng nhiễu:** chỉ báo khi giảm từ **1%** trở lên. Chủ sửa 3.500.000 thành
 * 3.499.000 không phải tin đáng đánh thức người dùng; báo những thay đổi đó sẽ
 * làm người ta tắt thông báo, và rồi bỏ lỡ lần giảm thật.
 */
export const MIN_PRICE_DROP_PERCENT = 1;

/**
 * Giá có giảm đủ để báo không.
 *
 * Hàm thuần, không đọc DB — test được và để ngưỡng chỉ nằm một chỗ.
 */
export function isMeaningfulDrop(
  oldPrice: Prisma.Decimal,
  newPrice: Prisma.Decimal,
): boolean {
  if (newPrice.greaterThanOrEqualTo(oldPrice)) return false;
  if (oldPrice.isZero()) return false;

  const dropPercent = oldPrice
    .minus(newPrice)
    .div(oldPrice)
    .times(100)
    .toNumber();

  return dropPercent >= MIN_PRICE_DROP_PERCENT;
}

/** Số tiền giảm, để nội dung thông báo nói rõ chứ không chỉ nói "đã giảm". */
export function dropAmount(
  oldPrice: Prisma.Decimal,
  newPrice: Prisma.Decimal,
): Prisma.Decimal {
  return oldPrice.minus(newPrice);
}

/**
 * Báo cho mọi người đã lưu tin rằng giá vừa giảm.
 *
 * Gọi **sau khi** cập nhật tin xong, và không chặn việc cập nhật nếu báo lỗi:
 * người dùng vừa sửa tin thành công, không nên thấy lỗi vì chuyện thông báo.
 * Lỗi ở đây để lại vết có `roomId`.
 */
export async function notifyPriceDrop(
  prisma: PrismaService,
  notifications: NotificationsService,
  logger: { warn: (message: string) => void },
  input: {
    roomId: string;
    roomTitle: string;
    oldPrice: Prisma.Decimal;
    newPrice: Prisma.Decimal;
  },
): Promise<void> {
  if (!isMeaningfulDrop(input.oldPrice, input.newPrice)) return;

  const savers = await prisma.savedRoom.findMany({
    where: { roomId: input.roomId },
    select: { userId: true },
  });

  if (savers.length === 0) return;

  const drop = dropAmount(input.oldPrice, input.newPrice).toFixed(0);
  const grouped = Number(drop).toLocaleString('vi-VN');

  // Người đã tắt `priceAlert` sẽ bị `NotificationsService.create` chặn — lọc ở
  // đó, không lọc ở đây, để luật tuỳ chọn chỉ nằm một chỗ.
  for (const saver of savers) {
    try {
      await notifications.create({
        userId: saver.userId,
        type: 'ROOM_PRICE_DROPPED',
        title: 'Tin bạn lưu vừa giảm giá',
        content: `"${input.roomTitle}" giảm ${grouped}đ, còn ${input.newPrice.toFixed(0)}đ/tháng.`,
        link: `/rooms/${input.roomId}`,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      logger.warn(
        `Không báo được giảm giá cho user ${saver.userId} (tin ${input.roomId}): ${reason}`,
      );
    }
  }
}
