import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import type { MeterActor } from '../lease/lease.invoice';

/**
 * Đánh giá **đang chờ chủ phòng xác nhận đã thuê** (`ENG-020`, `SCR-DASH-01`).
 *
 * **Vì sao cần:** `BR-TRUST-001…003` chốt 3 mức xác minh — `CONTACTED` (mới nhắn
 * tin), `LANDLORD_CONFIRMED`, `BOTH_CONFIRMED` — và chỉ mức 2–3 được gắn huy
 * hiệu "đã thuê". Nhưng **không có chỗ nào để chủ phòng bấm xác nhận**: endpoint
 * `POST /rooms/:roomId/reviews/:id/confirm-rental` có, mà chủ phòng không có
 * cách nào biết đánh giá nào đang chờ mình.
 *
 * Hệ quả: mọi đánh giá nằm ở `CONTACTED` vĩnh viễn, nên huy hiệu "đã thuê" gần
 * như không bao giờ xuất hiện — đúng thứ `BR-TRUST-002` muốn có.
 */

/** Một đánh giá đang chờ chủ phòng xác nhận. */
export interface PendingRentalConfirmation {
  reviewId: string;
  roomId: string;
  roomTitle: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  /** Người đã viết đánh giá. */
  reviewer: { id: string; fullName: string };
  /** Đã xác nhận hay chưa — hiện tại luôn `false` vì chỉ trả `CONTACTED`. */
  landlordConfirmed: boolean;
}

/**
 * Danh sách đánh giá trên tin **của mình** mà chủ phòng chưa xác nhận đã thuê.
 *
 * Chỉ trả `rentalVerification = CONTACTED` và `isVerified = true`: đánh giá chưa
 * qua kiểm duyệt thì chưa hiện công khai, chủ phòng không cần xác nhận một nội
 * dung có thể bị gỡ.
 *
 * `limit` chặn số dòng: chủ phòng nhiều tin có thể có hàng trăm đánh giá chờ, mà
 * màn dashboard chỉ cần vài cái mới nhất để nhắc việc.
 */
export async function listPendingRentalConfirmations(
  prisma: PrismaService,
  actor: MeterActor,
  options: { limit?: number } = {},
): Promise<PendingRentalConfirmation[]> {
  if (!can(actor, CAPABILITIES.ROOM_CREATE)) {
    // Người thuê không có tin nào để xác nhận — trả rỗng thay vì 403 để màn
    // dashboard của họ không vỡ.
    return [];
  }

  const reviews = await prisma.review.findMany({
    where: {
      // Đánh giá trên tin do mình sở hữu
      room: { ownerId: actor.id, deletedAt: null },
      rentalVerification: 'CONTACTED',
      isVerified: true,
      revokedAt: null,
    },
    select: {
      id: true,
      roomId: true,
      rating: true,
      comment: true,
      createdAt: true,
      landlordConfirmedAt: true,
      reviewer: { select: { id: true, fullName: true } },
      room: { select: { title: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: options.limit ?? 10,
  });

  return reviews.map((review) => ({
    reviewId: review.id,
    roomId: review.roomId,
    roomTitle: review.room.title,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    reviewer: review.reviewer,
    landlordConfirmed: review.landlordConfirmedAt !== null,
  }));
}

/**
 * Kiểm một người có phải chủ tin của đánh giá không.
 *
 * Tách ra để route xác nhận dùng **cùng** luật với danh sách — nếu chỉ kiểm
 * trong service xác nhận thì hai chỗ có thể lệch nhau.
 */
export async function assertRoomOwnerOfReview(
  prisma: PrismaService,
  reviewId: string,
  actor: MeterActor,
): Promise<void> {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { room: { select: { ownerId: true } } },
  });

  if (!review) return; // để service xác nhận trả 404 với thông điệp của nó

  if (review.room.ownerId !== actor.id) {
    throw new ForbiddenException('Chỉ chủ phòng của tin này mới xác nhận được');
  }
}
