import { PrismaService } from 'src/prisma/prisma.service';
import {
  findLeaseForReview,
  isVerifiedRental,
  raiseVerification,
  showsRentalBadge,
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

  // REQ: BR-TRUST-003 (thu hồi được, lưu vết, huy hiệu biến mất)
  describe('showsRentalBadge', () => {
    it('AC-TRUST-005: mức 3 chưa thu hồi thì hiện huy hiệu', () => {
      expect(
        showsRentalBadge({
          rentalVerification: 'BOTH_CONFIRMED',
          revokedAt: null,
        }),
      ).toBe(true);
    });

    it('AC-TRUST-006: đã thu hồi thì KHÔNG hiện huy hiệu dù mức 3', () => {
      expect(
        showsRentalBadge({
          rentalVerification: 'BOTH_CONFIRMED',
          revokedAt: new Date('2026-12-01'),
        }),
      ).toBe(false);
    });

    it('mức 1 không bao giờ hiện huy hiệu', () => {
      expect(
        showsRentalBadge({
          rentalVerification: 'CONTACTED',
          revokedAt: null,
        }),
      ).toBe(false);
    });
  });

  describe('raiseVerification', () => {
    const now = new Date('2026-12-01T00:00:00.000Z');

    // REQ: FR-TRUST-002 (hai bên tự xác nhận khi không có hợp đồng)
    it('AC-TRUST-007: chủ phòng xác nhận trước → mức 2', () => {
      const result = raiseVerification({
        current: 'CONTACTED',
        byLandlord: true,
        landlordConfirmedAt: null,
        renterConfirmedAt: null,
        revokedAt: null,
        now,
      });

      expect(result.level).toBe('LANDLORD_CONFIRMED');
      expect(result.landlordConfirmedAt).toEqual(now);
    });

    it('AC-TRUST-008: người thuê xác nhận sau khi chủ phòng đã xác nhận → mức 3', () => {
      const result = raiseVerification({
        current: 'LANDLORD_CONFIRMED',
        byLandlord: false,
        landlordConfirmedAt: new Date('2026-11-30'),
        renterConfirmedAt: null,
        revokedAt: null,
        now,
      });

      expect(result.level).toBe('BOTH_CONFIRMED');
      expect(result.renterConfirmedAt).toEqual(now);
    });

    it('chỉ một bên xác nhận (người thuê trước) → vẫn lên mức 2', () => {
      const result = raiseVerification({
        current: 'CONTACTED',
        byLandlord: false,
        landlordConfirmedAt: null,
        renterConfirmedAt: null,
        revokedAt: null,
        now,
      });

      expect(result.level).toBe('LANDLORD_CONFIRMED');
      expect(result.renterConfirmedAt).toEqual(now);
    });

    it('không hạ mức đang có', () => {
      const result = raiseVerification({
        current: 'BOTH_CONFIRMED',
        byLandlord: true,
        landlordConfirmedAt: new Date('2026-11-01'),
        renterConfirmedAt: new Date('2026-11-02'),
        revokedAt: null,
        now,
      });

      expect(result.level).toBe('BOTH_CONFIRMED');
    });

    it('AC-TRUST-009: đã thu hồi thì không tự nâng lại được', () => {
      const result = raiseVerification({
        current: 'CONTACTED',
        byLandlord: true,
        landlordConfirmedAt: null,
        renterConfirmedAt: null,
        revokedAt: new Date('2026-11-20'),
        now,
      });

      // Giữ nguyên, không cho hai bên tự xác nhận lại sau khi đã bị thu hồi
      expect(result.level).toBe('CONTACTED');
      expect(result.landlordConfirmedAt).toBeNull();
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
