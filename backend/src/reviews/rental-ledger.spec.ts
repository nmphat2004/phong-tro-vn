import { NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { getRentalLedger } from './rental-ledger';

/**
 * `ENG-020` — sổ xác minh "đã thuê" (`FR-TRUST-002`, `SCR-ROOM-07`).
 *
 * Vì sao cần: huy hiệu trên mỗi đánh giá cho biết *một* người đã ở đó, nhưng người
 * tìm phòng không biết **cả tin** đáng tin đến đâu. Sổ tổng hợp số đánh giá theo
 * từng mức để người đọc tự đánh giá (`ADR-012`: máy chỉ đề xuất).
 *
 * `LC-007`, `BR-TRUST-001…003`: ba mức, không phải boolean. `CONTACTED` (chỉ nhắn
 * tin) **không** phải đã thuê.
 */
describe('getRentalLedger (ENG-020)', () => {
  function makePrisma(grouped: unknown[], roomExists = true) {
    return {
      room: {
        findFirst: jest
          .fn()
          .mockResolvedValue(roomExists ? { id: 'room-1' } : null),
      },
      review: { groupBy: jest.fn().mockResolvedValue(grouped) },
    } as unknown as PrismaService;
  }

  function row(level: string, count: number, maxDate: Date | null = null) {
    return {
      rentalVerification: level,
      _count: { _all: count },
      _max: { landlordConfirmedAt: maxDate },
    };
  }

  it('AC-TRUST-060: đếm đúng từng mức xác minh', async () => {
    const prisma = makePrisma([
      row('CONTACTED', 5),
      row('LANDLORD_CONFIRMED', 3, new Date('2026-11-01T00:00:00Z')),
      row('BOTH_CONFIRMED', 2, new Date('2026-11-20T00:00:00Z')),
    ]);

    const ledger = await getRentalLedger(prisma, 'room-1');

    expect(ledger.totalReviews).toBe(10);
    expect(ledger.landlordConfirmed).toBe(3);
    expect(ledger.bothConfirmed).toBe(2);
    expect(ledger.contactedOnly).toBe(5);
  });

  /**
   * `BR-TRUST-002`: `CONTACTED` **không** phải đã thuê, nên không được tính vào
   * `verifiedReviews` — nếu tính thì tin chỉ có người nhắn tin cũng trông đã xác minh.
   */
  it('AC-TRUST-061: CONTACTED KHÔNG tính là đã xác minh', async () => {
    const prisma = makePrisma([
      row('CONTACTED', 5),
      row('LANDLORD_CONFIRMED', 3, new Date('2026-11-01T00:00:00Z')),
    ]);

    const ledger = await getRentalLedger(prisma, 'room-1');

    expect(ledger.verifiedReviews).toBe(3);
    expect(ledger.verifiedReviews).not.toBe(8);
  });

  it('AC-TRUST-062: chỉ đếm đánh giá đã duyệt (isVerified = true)', async () => {
    const prisma = makePrisma([]);

    await getRentalLedger(prisma, 'room-1');

    const call = (prisma as unknown as { review: { groupBy: jest.Mock } })
      .review.groupBy.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(call.where.isVerified).toBe(true);
    expect(call.where.roomId).toBe('room-1');
  });

  it('AC-TRUST-063: ngày xác nhận gần nhất lấy từ mức đã xác nhận', async () => {
    const prisma = makePrisma([
      row('CONTACTED', 5),
      row('LANDLORD_CONFIRMED', 1, new Date('2026-11-01T00:00:00Z')),
      row('BOTH_CONFIRMED', 1, new Date('2026-11-25T00:00:00Z')),
    ]);

    const ledger = await getRentalLedger(prisma, 'room-1');

    expect(ledger.lastConfirmedAt?.toISOString()).toBe(
      '2026-11-25T00:00:00.000Z',
    );
  });

  it('AC-TRUST-064: chưa có xác nhận nào thì lastConfirmedAt = null', async () => {
    const prisma = makePrisma([row('CONTACTED', 3)]);

    const ledger = await getRentalLedger(prisma, 'room-1');

    expect(ledger.lastConfirmedAt).toBeNull();
    expect(ledger.verifiedReviews).toBe(0);
  });

  it('AC-TRUST-065: tin không tồn tại thì 404', async () => {
    const prisma = makePrisma([], false);

    await expect(getRentalLedger(prisma, 'khong-co')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
