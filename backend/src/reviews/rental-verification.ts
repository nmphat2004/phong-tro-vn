import { RentalVerification } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

/**
 * Suy mức xác minh "đã thuê" của một đánh giá (`LC-007`, `BR-TRUST-001…003`).
 *
 * Ba mức, không phải boolean:
 * 1. `CONTACTED` — người đánh giá đã nhắn tin cho chủ phòng. **Không** có nghĩa
 *    đã thuê, nên **không** được gắn huy hiệu (`BR-TRUST-002`).
 * 2. `LANDLORD_CONFIRMED` — có hợp đồng thuê giữa hai bên: chủ phòng đã xác
 *    nhận cho thuê. Được huy hiệu.
 * 3. `BOTH_CONFIRMED` — hợp đồng đã **cả hai bên** ký (`signedByLandlordAt` và
 *    `signedByRenterAt` đều có). Được huy hiệu.
 *
 * Hợp đồng là bằng chứng mạnh nhất đang có; chưa có hợp đồng thì dừng ở mức 1
 * chứ **không** suy đoán — thà thiếu huy hiệu còn hơn gắn huy hiệu sai.
 */
export function verificationFromLease(
  lease: {
    signedByLandlordAt: Date | null;
    signedByRenterAt: Date | null;
  } | null,
): {
  level: RentalVerification;
  landlordConfirmedAt: Date | null;
  renterConfirmedAt: Date | null;
} {
  if (!lease) {
    return {
      level: 'CONTACTED',
      landlordConfirmedAt: null,
      renterConfirmedAt: null,
    };
  }

  const bothSigned =
    lease.signedByLandlordAt !== null && lease.signedByRenterAt !== null;

  return {
    level: bothSigned ? 'BOTH_CONFIRMED' : 'LANDLORD_CONFIRMED',
    landlordConfirmedAt: lease.signedByLandlordAt,
    renterConfirmedAt: lease.signedByRenterAt,
  };
}

/**
 * Tìm hợp đồng thuê đang có giữa người đánh giá và chủ phòng của tin.
 *
 * Hợp đồng đã `ENDED` vẫn tính — người đã thuê rồi chuyển đi vẫn là người đã
 * thuê thật, và đánh giá của họ đúng là đánh giá "đã thuê".
 */
export async function findLeaseForReview(
  prisma: PrismaService,
  input: { roomId: string; reviewerId: string; landlordId: string },
): Promise<{
  signedByLandlordAt: Date | null;
  signedByRenterAt: Date | null;
} | null> {
  return prisma.leaseContract.findFirst({
    where: {
      roomId: input.roomId,
      renterId: input.reviewerId,
      landlordId: input.landlordId,
    },
    select: { signedByLandlordAt: true, signedByRenterAt: true },
    orderBy: { createdAt: 'desc' },
  });
}

/** Chỉ mức 2–3 mới được gắn huy hiệu "đã thuê" (`BR-TRUST-002`). */
export function isVerifiedRental(level: RentalVerification): boolean {
  return level === 'LANDLORD_CONFIRMED' || level === 'BOTH_CONFIRMED';
}

/**
 * Huy hiệu "đã thuê" có đang hiện không — mức 2–3 **và chưa bị thu hồi**.
 *
 * `BR-TRUST-003`: trạng thái xác minh thu hồi được nhưng **không xoá dòng**;
 * nên mọi chỗ hiển thị phải hỏi hàm này, không chỉ so `rentalVerification`.
 */
export function showsRentalBadge(review: {
  rentalVerification: RentalVerification;
  revokedAt: Date | null;
}): boolean {
  return (
    review.revokedAt === null && isVerifiedRental(review.rentalVerification)
  );
}

/**
 * Một bên tự xác nhận đã thuê, đẩy mức xác minh lên (`FR-TRUST-002`).
 *
 * Dùng khi **không có hợp đồng** trên hệ thống — hai bên vẫn xác nhận được với
 * nhau. Có hợp đồng thì mức đã tự suy từ chữ ký (`verificationFromLease`) và
 * đường đó chính xác hơn, nên hàm này chỉ nâng, **không hạ** mức đang có.
 *
 * `BR-TRUST-003`: đánh giá đã bị thu hồi thì không tự nâng lại được — phải để
 * người xử lý khiếu nại quyết định, nếu không thì hai bên "báo sai" xong lại tự
 * xác nhận lại, vô hiệu hoá việc thu hồi.
 */
export function raiseVerification(input: {
  current: RentalVerification;
  byLandlord: boolean;
  landlordConfirmedAt: Date | null;
  renterConfirmedAt: Date | null;
  revokedAt: Date | null;
  now: Date;
}): {
  level: RentalVerification;
  landlordConfirmedAt: Date | null;
  renterConfirmedAt: Date | null;
} {
  if (input.revokedAt !== null) {
    return {
      level: input.current,
      landlordConfirmedAt: input.landlordConfirmedAt,
      renterConfirmedAt: input.renterConfirmedAt,
    };
  }

  const landlordAt =
    (input.byLandlord ? input.now : null) ?? input.landlordConfirmedAt;
  const renterAt =
    (input.byLandlord ? null : input.now) ?? input.renterConfirmedAt;

  // Cả hai bên đã xác nhận → mức 3; một bên → mức 2; chưa ai → giữ nguyên
  let level: RentalVerification = input.current;
  if (landlordAt !== null && renterAt !== null) level = 'BOTH_CONFIRMED';
  else if (landlordAt !== null || renterAt !== null) {
    if (!isVerifiedRental(input.current)) level = 'LANDLORD_CONFIRMED';
  }

  return {
    level,
    landlordConfirmedAt: landlordAt,
    renterConfirmedAt: renterAt,
  };
}
