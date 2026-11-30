import { PrismaService } from 'src/prisma/prisma.service';
import {
  FRAUD_SCORE_RETENTION_DAYS,
  pruneFraudScores,
  reconcileRoomRatings,
} from './data-reconcile';

/**
 * `ENG-016` + `API-003` — dọn và đối soát dữ liệu dẫn xuất.
 *
 * Hai con số **chép lại** từ dữ liệu khác (`fraud_scores` từ điểm chấm,
 * `Room.avgRating` từ các đánh giá) đều có ngày lệch. Không có job đối soát thì
 * cái lệch không bao giờ được phát hiện.
 */
describe('data-reconcile (ENG-016, API-003)', () => {
  const now = Date.now();

  describe('pruneFraudScores', () => {
    function makePrisma(count: number) {
      return {
        fraudScore: {
          deleteMany: jest.fn().mockResolvedValue({ count }),
        },
      } as unknown as PrismaService;
    }

    it('AC-API-030: xoá dòng fraud_scores cũ hơn hạn giữ', async () => {
      const prisma = makePrisma(12);

      const result = await pruneFraudScores(prisma);

      expect(result.deleted).toBe(12);
      const call = (
        prisma as unknown as { fraudScore: { deleteMany: jest.Mock } }
      ).fraudScore.deleteMany.mock.calls[0][0] as {
        where: { createdAt: { lt: Date } };
      };
      // Mốc cắt phải xấp xỉ `retentionDays` trước bây giờ
      const expected = now - FRAUD_SCORE_RETENTION_DAYS * 24 * 3_600_000;
      expect(
        Math.abs(call.where.createdAt.lt.getTime() - expected),
      ).toBeLessThan(5_000);
    });

    // Job đêm không được sập vì việc dọn dẹp
    it('AC-API-031: lỗi CSDL thì nuốt, trả 0', async () => {
      const prisma = {
        fraudScore: {
          deleteMany: jest.fn().mockRejectedValue(new Error('CSDL lỗi')),
        },
      } as unknown as PrismaService;

      await expect(pruneFraudScores(prisma)).resolves.toEqual({ deleted: 0 });
    });
  });

  describe('reconcileRoomRatings', () => {
    /**
     * Mock đủ cho `recalculateRoomRating`: hàm thật gọi
     * `review.aggregate` **rồi** `room.update`. Thiếu `room.update` thì test đỏ
     * vì lý do sai (TypeError) chứ không phải vì logic đối soát sai.
     */
    function makePrisma(
      rooms: {
        id: string;
        avgRating: unknown;
        reviewCount: number;
        reviews: { rating: number }[];
      }[],
    ) {
      return {
        room: {
          findMany: jest.fn().mockResolvedValue(rooms),
          update: jest.fn().mockResolvedValue({}),
        },
        review: {
          aggregate: jest.fn().mockResolvedValue({
            _avg: { rating: 5 },
            _count: { id: 1 },
          }),
        },
      } as unknown as PrismaService;
    }

    const recalcCalls = (prisma: PrismaService) =>
      (prisma as unknown as { review: { aggregate: jest.Mock } }).review
        .aggregate;

    it('AC-API-032: tin đã đúng thì KHÔNG ghi lại', async () => {
      const prisma = makePrisma([
        {
          id: 'r1',
          avgRating: 5,
          reviewCount: 1,
          reviews: [{ rating: 5 }],
        },
      ]);

      const result = await reconcileRoomRatings(prisma);

      expect(result).toEqual({ checked: 1, fixed: 0 });
      expect(recalcCalls(prisma)).not.toHaveBeenCalled();
    });

    // Lệch số đếm: phải tính lại
    it('AC-API-033: reviewCount lệch thì tính lại', async () => {
      const prisma = makePrisma([
        {
          id: 'r1',
          avgRating: 5,
          reviewCount: 9,
          reviews: [{ rating: 5 }],
        },
      ]);

      const result = await reconcileRoomRatings(prisma);

      expect(result.fixed).toBe(1);
      expect(recalcCalls(prisma)).toHaveBeenCalledTimes(1);
    });

    // Bỏ sót trường hợp này là lỗi thật: sửa điểm không đổi số dòng
    it('AC-API-034: cùng số đếm nhưng avgRating lệch thì vẫn tính lại', async () => {
      const prisma = makePrisma([
        {
          id: 'r1',
          avgRating: 3,
          reviewCount: 2,
          reviews: [{ rating: 5 }, { rating: 5 }],
        },
      ]);

      const result = await reconcileRoomRatings(prisma);

      expect(result.fixed).toBe(1);
    });

    // Sai số dấu phẩy động không được làm job ghi lại mọi tin mỗi đêm
    it('AC-API-035: chênh lệch trong dung sai thì không ghi lại', async () => {
      const prisma = makePrisma([
        {
          id: 'r1',
          avgRating: 4.666666666666667,
          reviewCount: 3,
          reviews: [{ rating: 5 }, { rating: 5 }, { rating: 4 }],
        },
      ]);

      const result = await reconcileRoomRatings(prisma);

      expect(result.fixed).toBe(0);
    });

    // Điều kiện đếm phải khớp recalculateRoomRating (chỉ isVerified)
    it('AC-API-036: chỉ đếm đánh giá đã xác thực, giống hàm tính điểm', async () => {
      const prisma = makePrisma([]);

      await reconcileRoomRatings(prisma);

      const call = (prisma as unknown as { room: { findMany: jest.Mock } }).room
        .findMany.mock.calls[0][0] as {
        select: { reviews: { where: { isVerified: boolean } } };
      };
      expect(call.select.reviews.where).toEqual({ isVerified: true });
    });

    it('AC-API-037: tin chưa có đánh giá mà đang có điểm thì đưa về 0', async () => {
      const prisma = makePrisma([
        {
          id: 'r1',
          avgRating: 4,
          reviewCount: 2,
          reviews: [],
        },
      ]);

      const result = await reconcileRoomRatings(prisma);

      expect(result.fixed).toBe(1);
    });

    it('AC-API-038: lỗi CSDL thì nuốt, không ném ra job đêm', async () => {
      const prisma = {
        room: {
          findMany: jest.fn().mockRejectedValue(new Error('CSDL lỗi')),
        },
      } as unknown as PrismaService;

      await expect(reconcileRoomRatings(prisma)).resolves.toEqual({
        checked: 0,
        fixed: 0,
      });
    });
  });
});
