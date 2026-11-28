import { FakeListingService } from './fake-listing.service';
import { FakeReviewService } from './fake-review.service';
import { FraudScoreService } from './fraud-score.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * ENG-016: lưu kết quả chấm gian lận để admin không phải chấm lại mỗi lần mở
 * danh sách; lỗi chấm phải được log chứ không nuốt im lặng.
 */
describe('FraudScoreService (ENG-016)', () => {
  let service: FraudScoreService;
  let prisma: {
    fraudScore: { create: jest.Mock; findMany: jest.Mock };
  };
  let fakeListing: { analyzeRoom: jest.Mock };
  let fakeReview: { analyze: jest.Mock };

  const outcome = {
    score: 60,
    action: 'flag',
    reasons: ['Tài khoản tạo trong 24 giờ'],
    details: { newAccount: 25, duplicateImages: 35 },
  };

  beforeEach(() => {
    prisma = {
      fraudScore: {
        create: jest.fn().mockResolvedValue({ id: 'fs1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    fakeListing = { analyzeRoom: jest.fn().mockResolvedValue(outcome) };
    fakeReview = { analyze: jest.fn().mockResolvedValue(outcome) };

    service = new FraudScoreService(
      prisma as unknown as PrismaService,
      fakeListing as unknown as FakeListingService,
      fakeReview as unknown as FakeReviewService,
    );
  });

  describe('analyzeAndStoreRoom', () => {
    it('AC-FRAUD-011: chấm xong thì lưu điểm, chi tiết và lý do', async () => {
      const result = await service.analyzeAndStoreRoom('room1');

      expect(result).toEqual(outcome);
      expect(prisma.fraudScore.create).toHaveBeenCalledWith({
        data: {
          roomId: 'room1',
          reviewId: null,
          score: 60,
          action: 'flag',
          reasons: outcome.reasons,
          details: outcome.details,
        },
      });
    });

    it('chấm lỗi thì trả null và KHÔNG lưu dòng rác', async () => {
      fakeListing.analyzeRoom.mockRejectedValue(new Error('AI sập'));

      const result = await service.analyzeAndStoreRoom('room1');

      expect(result).toBeNull();
      expect(prisma.fraudScore.create).not.toHaveBeenCalled();
    });
  });

  describe('analyzeAndStoreReview', () => {
    it('lưu điểm gắn reviewId, không gắn roomId', async () => {
      await service.analyzeAndStoreReview({
        reviewId: 'review1',
        reviewerId: 'user1',
        roomId: 'room1',
        rating: 5,
        comment: 'phòng tốt',
        createdAt: new Date('2026-11-01T00:00:00.000Z'),
      });

      expect(prisma.fraudScore.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          roomId: null,
          reviewId: 'review1',
          score: 60,
        }) as unknown,
      });
    });
  });

  describe('latestForRooms', () => {
    it('AC-FRAUD-012: đọc một truy vấn cho nhiều tin, lấy bản mới nhất', async () => {
      prisma.fraudScore.findMany.mockResolvedValue([
        { roomId: 'room1', ...outcome },
      ]);

      const map = await service.latestForRooms(['room1', 'room2']);

      expect(prisma.fraudScore.findMany).toHaveBeenCalledWith({
        where: { roomId: { in: ['room1', 'room2'] } },
        orderBy: { createdAt: 'desc' },
        distinct: ['roomId'],
      });
      expect(map.get('room1')).toEqual(outcome);
      expect(map.get('room2')).toBeUndefined();
    });

    it('danh sách rỗng thì không truy vấn CSDL', async () => {
      const map = await service.latestForRooms([]);

      expect(map.size).toBe(0);
      expect(prisma.fraudScore.findMany).not.toHaveBeenCalled();
    });
  });

  describe('latestForReviews', () => {
    it('đọc một truy vấn cho nhiều đánh giá', async () => {
      prisma.fraudScore.findMany.mockResolvedValue([
        { reviewId: 'review1', ...outcome },
      ]);

      const map = await service.latestForReviews(['review1']);

      expect(prisma.fraudScore.findMany).toHaveBeenCalledWith({
        where: { reviewId: { in: ['review1'] } },
        orderBy: { createdAt: 'desc' },
        distinct: ['reviewId'],
      });
      expect(map.get('review1')).toEqual(outcome);
    });
  });
});
