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
