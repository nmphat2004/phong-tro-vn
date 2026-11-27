import { PrismaService } from '../prisma/prisma.service';
import { FakeReviewService } from './fake-review.service';

describe('FakeReviewService (ENG-003, ENG-014)', () => {
  let service: FakeReviewService;
  let prisma: {
    user: { findUnique: jest.Mock };
    room: { findUnique: jest.Mock };
    review: { findMany: jest.Mock };
  };

  const now = new Date('2026-06-01T12:00:00.000Z');
  const oldUserDate = new Date('2025-01-01T00:00:00.000Z');

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      room: { findUnique: jest.fn() },
      review: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new FakeReviewService(prisma as unknown as PrismaService);
  });

  it('BR-FRAUD-008: returns cleanResult (score 0, approve) when user or room not found', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });

    const res = await service.analyze(
      'u1',
      'r1',
      5,
      'Phòng rất sạch sẽ và thoáng mát',
    );
    expect(res).toEqual({
      score: 0,
      isSuspicious: false,
      action: 'approve',
      reasons: [],
      details: {},
    });
  });

  it('AC-FRAUD-008 / BR-FRAUD-006: penalizes empty comment 15 pts and short comment (< 15 chars) 10 pts', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      createdAt: oldUserDate,
    });
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });

    const emptyRes = await service.analyze('u1', 'r1', 4, '   ', now);
    expect(emptyRes.details.shortComment).toBe(15);

    const shortRes = await service.analyze('u1', 'r1', 4, 'Ổn nhé', now);
    expect(shortRes.details.shortComment).toBe(10);

    const okRes = await service.analyze(
      'u1',
      'r1',
      4,
      'Phòng sạch sẽ, yên tĩnh, chủ nhà thân thiện.',
      now,
    );
    expect(okRes.details.shortComment).toBe(0);
  });

  it('AC-FRAUD-007: owner reviewing own room adds 50 pts', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'owner1',
      createdAt: oldUserDate,
    });
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });

    const res = await service.analyze(
      'owner1',
      'r1',
      4,
      'Phòng sạch sẽ, yên tĩnh, chủ nhà thân thiện.',
      now,
    );
    expect(res.details.selfReview).toBe(50);
    expect(res.score).toBe(50);
    expect(res.action).toBe('approve');
  });

  it('AC-FRAUD-001 / BR-FRAUD-001..004: classifies approve (<60), flag (60..79), reject (>=80)', async () => {
    const recent6h = new Date(now.getTime() - 2 * 3600000);
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', createdAt: recent6h });
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });

    // accountAge (<1d = 30) + reviewTooSoon (<6h = 10) + empty (15) = 55 -> approve
    const approveRes = await service.analyze('u1', 'r1', 4, '', now);
    expect(approveRes.score).toBe(55);
    expect(approveRes.isSuspicious).toBe(false);
    expect(approveRes.action).toBe('approve');

    // Add spamKeyword (+15 at 5 stars) -> 70 -> flag
    const flagRes = await service.analyze(
      'u1',
      'r1',
      5,
      'Phòng ở đây rất tuyệt vời lắm luôn mọi người',
      now,
    );
    // 30 + 10 + 0 + 15 = 55 -> let's use selfReview or <1h account
    expect(flagRes.score).toBe(55);

    const veryNew = new Date(now.getTime() - 10 * 60000); // 10 mins -> 30 + 25 = 55
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', createdAt: veryNew });
    // 30 + 25 + 10 (short) = 65 -> flag
    const trueFlag = await service.analyze('u1', 'r1', 4, 'Tạm ổn', now);
    expect(trueFlag.score).toBe(65);
    expect(trueFlag.isSuspicious).toBe(true);
    expect(trueFlag.action).toBe('flag');

    // 30 + 25 + 15 (empty) + 15 (spam) = 85 -> reject (or selfReview +50)
    const rejectRes = await service.analyze('u1', 'r1', 5, 'hoàn hảo', now);
    // 30 + 25 + 10 + 15 = 80 -> reject
    expect(rejectRes.score).toBe(80);
    expect(rejectRes.action).toBe('reject');
  });

  it('AC-FRAUD-002 / BR-FRAUD-001: caps accumulated score at 100', async () => {
    const veryNew = new Date(now.getTime() - 10 * 60000);
    prisma.user.findUnique.mockResolvedValue({
      id: 'owner1',
      createdAt: veryNew,
    });
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });
    prisma.review.findMany.mockResolvedValue([
      { reviewerId: 'u2' },
      { reviewerId: 'u3' },
      { reviewerId: 'u4' },
    ]);

    const res = await service.analyze(
      'owner1',
      'r1',
      5,
      'hoàn hảo',
      now,
      '1.2.3.4',
    );
    expect(res.score).toBe(100);
    expect(res.action).toBe('reject');
    expect(res.isSuspicious).toBe(true);
  });
});
