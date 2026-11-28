import { PrismaService } from 'src/prisma/prisma.service';

/**
 * Tính lại `avgRating`/`reviewCount` của một phòng từ các đánh giá **đã duyệt**
 * (`isVerified: true`).
 *
 * Trước `API-003` hàm này bị chép nguyên ở `reviews.service.ts` và
 * `admin.service.ts`; nay cả hai gọi vào đây để một công thức chỉ có một bản.
 *
 * REQ: BR-REVIEW-004 (điểm trung bình chỉ tính đánh giá đã duyệt)
 */
export async function recalculateRoomRating(
  prisma: PrismaService,
  roomId: string,
): Promise<{ avgRating: number; reviewCount: number }> {
  const result = await prisma.review.aggregate({
    where: { roomId, isVerified: true },
    _avg: { rating: true },
    _count: { id: true },
  });

  const avgRating = result._avg.rating ?? 0;
  const reviewCount = result._count.id;

  await prisma.room.update({
    where: { id: roomId },
    data: { avgRating, reviewCount },
  });

  return { avgRating, reviewCount };
}
