import { PrismaService } from 'src/prisma/prisma.service';
import { recalculateRoomRating } from './room-rating';

/**
 * API-003: một công thức tính lại điểm trung bình dùng chung cho `reviews` và
 * `admin` (trước đây mỗi nơi một bản sao).
 */
describe('recalculateRoomRating (API-003)', () => {
  function makePrisma(avg: number | null, count: number) {
    const prisma = {
      review: {
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: avg },
          _count: { id: count },
        }),
      },
      room: { update: jest.fn().mockResolvedValue({}) },
    };
    return prisma as unknown as PrismaService & {
      review: { aggregate: jest.Mock };
      room: { update: jest.Mock };
    };
  }

  // REQ: BR-REVIEW-004 (chỉ tính đánh giá đã duyệt)
  it('AC-REVIEW-007: chỉ gộp đánh giá có isVerified true', async () => {
    const prisma = makePrisma(4.5, 2);

    await recalculateRoomRating(prisma, 'room1');

    expect(prisma.review.aggregate).toHaveBeenCalledWith({
      where: { roomId: 'room1', isVerified: true },
      _avg: { rating: true },
      _count: { id: true },
    });
  });

  it('ghi điểm trung bình và số đánh giá xuống phòng', async () => {
    const prisma = makePrisma(4.5, 2);

    const result = await recalculateRoomRating(prisma, 'room1');

    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room1' },
      data: { avgRating: 4.5, reviewCount: 2 },
    });
    expect(result).toEqual({ avgRating: 4.5, reviewCount: 2 });
  });

  it('phòng chưa có đánh giá nào thì điểm 0, đếm 0', async () => {
    const prisma = makePrisma(null, 0);

    const result = await recalculateRoomRating(prisma, 'room1');

    expect(result).toEqual({ avgRating: 0, reviewCount: 0 });
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room1' },
      data: { avgRating: 0, reviewCount: 0 },
    });
  });
});
