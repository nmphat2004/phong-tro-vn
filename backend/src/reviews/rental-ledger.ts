import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';

/**
 * Sổ xác minh "đã thuê" của một tin (`ENG-020`, `FR-TRUST-002`, `SCR-ROOM-07`).
 *
 * **Vì sao cần:** huy hiệu "đã thuê" trên mỗi đánh giá cho biết *một* người đã ở
 * đó, nhưng người tìm phòng không kiểm chứng được **cả tin** đáng tin đến đâu. Sổ
 * này tổng hợp: bao nhiêu đánh giá, bao nhiêu có xác minh, và ở mức nào — để người
 * đọc tự đánh giá thay vì tin một con số tổng hợp do máy tính.
 *
 * **`BR-TRUST-001…003`, `LC-007`:** ba mức, không phải boolean.
 * - `CONTACTED` — chỉ nhắn tin, **không** phải đã thuê (`BR-TRUST-002`).
 * - `LANDLORD_CONFIRMED` — có hợp đồng, chủ phòng đã xác nhận.
 * - `BOTH_CONFIRMED` — hợp đồng được **cả hai** bên ký.
 *
 * Sổ trả **số đếm theo từng mức**, không trả một điểm tổng hợp: người đọc tự thấy
 * "3 đánh giá, trong đó 0 có xác minh" đáng tin hơn một con số ẩn công thức
 * (`ADR-012`: máy chỉ đề xuất).
 *
 * **Chỉ đếm đánh giá đã duyệt** (`APPROVED`): đánh giá đang chờ duyệt hoặc bị từ
 * chối không được làm sổ trông dày hơn thực tế.
 */
export interface RentalLedger {
  roomId: string;
  /** Tổng số đánh giá đã duyệt. */
  totalReviews: number;
  /** Số đánh giá có xác minh "đã thuê" (từ `LANDLORD_CONFIRMED` trở lên). */
  verifiedReviews: number;
  /** Chỉ có hợp đồng phía chủ phòng xác nhận. */
  landlordConfirmed: number;
  /** Hợp đồng được **cả hai** bên ký — mức mạnh nhất. */
  bothConfirmed: number;
  /**
   * Số đánh giá chỉ dừng ở mức "đã nhắn tin".
   *
   * Trả riêng để giao diện nói rõ "có N đánh giá nhưng chưa xác minh" thay vì gộp
   * vào tổng và để người đọc tưởng tất cả đều đã xác minh.
   */
  contactedOnly: number;
  /** Ngày xác nhận gần nhất, để người đọc biết sổ này cũ hay mới. */
  lastConfirmedAt: Date | null;
}

export async function getRentalLedger(
  prisma: PrismaService,
  roomId: string,
): Promise<RentalLedger> {
  const room = await prisma.room.findFirst({
    where: { id: roomId, deletedAt: null },
    select: { id: true },
  });
  if (!room) throw new NotFoundException('Room not found');

  // Đếm theo từng mức trong **một** lượt gom nhóm, không bốn lượt đếm riêng.
  const grouped = await prisma.review.groupBy({
    by: ['rentalVerification'],
    // `isVerified` là cờ **đã duyệt** trong mô hình này (tên gốc của dự án).
    // Chỉ đếm đánh giá đã duyệt: đánh giá đang chờ hoặc bị từ chối không được làm
    // sổ trông dày hơn thực tế.
    where: { roomId, isVerified: true },
    _count: { _all: true },
    _max: { landlordConfirmedAt: true },
  });

  const countOf = (level: string) =>
    grouped.find((row) => row.rentalVerification === level)?._count._all ?? 0;

  const totalReviews = grouped.reduce((sum, row) => sum + row._count._all, 0);
  const landlordConfirmed = countOf('LANDLORD_CONFIRMED');
  const bothConfirmed = countOf('BOTH_CONFIRMED');
  const contactedOnly = countOf('CONTACTED');

  /**
   * Ngày xác nhận gần nhất lấy từ `_max` của **cả hai** mức đã xác nhận: mức
   * `BOTH_CONFIRMED` cũng có `landlordConfirmedAt`, nên lấy max trên toàn bộ nhóm
   * đã xác nhận là đúng. Bỏ qua mức `CONTACTED` vì nó không có ngày xác nhận.
   */
  const confirmedDates = grouped
    .filter((row) => row.rentalVerification !== 'CONTACTED')
    .map((row) => row._max.landlordConfirmedAt)
    .filter((value): value is Date => value instanceof Date);
  const lastConfirmedAt =
    confirmedDates.length > 0
      ? new Date(Math.max(...confirmedDates.map((d) => d.getTime())))
      : null;

  return {
    roomId,
    totalReviews,
    verifiedReviews: landlordConfirmed + bothConfirmed,
    landlordConfirmed,
    bothConfirmed,
    contactedOnly,
    lastConfirmedAt,
  };
}
