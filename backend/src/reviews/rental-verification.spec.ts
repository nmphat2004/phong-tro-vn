import { PrismaService } from 'src/prisma/prisma.service';
import {
  findLeaseForReview,
  isVerifiedRental,
  verificationFromLease,
} from './rental-verification';

/**
 * `FR-TRUST-002` / `BR-TRUST-001…003` / `LC-007`: mức xác minh "đã thuê" có ba
 * mức, không phải boolean. Đây là lỗi đã sửa: trước đây `reviews.service.ts`
 * luôn gán `rentalVerified: true` khi có hội thoại, nên người **chưa thuê** vẫn
 * được gắn huy hiệu "đã thuê".
 */
describe('rental-verification (FR-TRUST-002)', () => {
  describe('verificationFromLease', () => {
    // REQ: BR-TRUST-001 (ba mức) + BR-TRUST-002 (mức 1 KHÔNG có huy hiệu)
    it('AC-TRUST-001: không có hợp đồng thì chỉ là mức 1 (đã nhắn tin)', () => {
      const result = verificationFromLease(null);

      expect(result.level).toBe('CONTACTED');
      expect(result.landlordConfirmedAt).toBeNull();
      expect(result.renterConfirmedAt).toBeNull();
      // Mức 1 không được huy hiệu
      expect(isVerifiedRental(result.level)).toBe(false);
    });

    it('AC-TRUST-002: có hợp đồng chủ phòng đã ký là mức 2', () => {
      const signed = new Date('2026-12-01T00:00:00.000Z');
      const result = verificationFromLease({
        signedByLandlordAt: signed,
        signedByRenterAt: null,
      });

      expect(result.level).toBe('LANDLORD_CONFIRMED');
      expect(result.landlordConfirmedAt).toEqual(signed);
      expect(isVerifiedRental(result.level)).toBe(true);
    });

    it('AC-TRUST-003: cả hai bên ký là mức 3', () => {
      const landlordAt = new Date('2026-12-01T00:00:00.000Z');
      const renterAt = new Date('2026-12-02T00:00:00.000Z');
      const result = verificationFromLease({
        signedByLandlordAt: landlordAt,
        signedByRenterAt: renterAt,
      });

      expect(result.level).toBe('BOTH_CONFIRMED');
      expect(result.landlordConfirmedAt).toEqual(landlordAt);
      expect(result.renterConfirmedAt).toEqual(renterAt);
      expect(isVerifiedRental(result.level)).toBe(true);
    });

    it('AC-TRUST-004: hợp đồng nháp (chưa ai ký) vẫn là mức 2, không phải mức 1', () => {
      // Có hợp đồng nghĩa là chủ phòng đã lập hợp đồng cho người này — đó là
      // xác nhận của chủ phòng, khác với "chỉ mới nhắn tin".
      const result = verificationFromLease({
        signedByLandlordAt: null,
        signedByRenterAt: null,
      });

      expect(result.level).toBe('LANDLORD_CONFIRMED');
    });
  });

  describe('isVerifiedRental', () => {
    it('chỉ mức 2 và 3 mới được huy hiệu', () => {
      expect(isVerifiedRental('CONTACTED')).toBe(false);
      expect(isVerifiedRental('LANDLORD_CONFIRMED')).toBe(true);
      expect(isVerifiedRental('BOTH_CONFIRMED')).toBe(true);
    });
  });

  describe('findLeaseForReview', () => {
    it('tìm hợp đồng giữa người đánh giá và chủ phòng của tin', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        signedByLandlordAt: new Date(),
        signedByRenterAt: null,
      });
      const prisma = {
        leaseContract: { findFirst },
      } as unknown as PrismaService;

      await findLeaseForReview(prisma, {
        roomId: 'room1',
        reviewerId: 'renter1',
        landlordId: 'owner1',
      });

      expect(findFirst).toHaveBeenCalledWith({
        where: {
          roomId: 'room1',
          renterId: 'renter1',
          landlordId: 'owner1',
        },
        select: { signedByLandlordAt: true, signedByRenterAt: true },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('không có hợp đồng thì trả null', async () => {
      const prisma = {
        leaseContract: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(
        findLeaseForReview(prisma, {
          roomId: 'room1',
          reviewerId: 'renter1',
          landlordId: 'owner1',
        }),
      ).resolves.toBeNull();
    });
  });
});
