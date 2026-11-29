import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AiService } from '../analytics/ai.service';
import { FakeReviewService } from '../fraud/fake-review.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewsService } from './reviews.service';

describe('ReviewsService (ENG-003)', () => {
  let service: ReviewsService;
  let prisma: {
    room: { findUnique: jest.Mock; update: jest.Mock };
    review: {
      findFirst: jest.Mock;
      create: jest.Mock;
      aggregate: jest.Mock;
      findMany: jest.Mock;
      updateMany: jest.Mock;
    };
    conversation: { findFirst: jest.Mock };
    leaseContract: { findFirst: jest.Mock };
  };
  let fakeReviewService: { analyze: jest.Mock };
  let aiService: { generateText: jest.Mock };
  let notificationsService: { create: jest.Mock };

  const dto = {
    rating: 5,
    cleanRating: 5,
    securityRating: 5,
    landlordRating: 5,
    locationRating: 5,
    comment: 'Phòng rất sạch sẽ, thoáng mát và an ninh tốt.',
  };

  beforeEach(() => {
    prisma = {
      room: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      // FR-TRUST-002: mức "đã thuê" suy từ hợp đồng; mặc định không có hợp đồng
      leaseContract: { findFirst: jest.fn().mockResolvedValue(null) },
      review: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'rev1', ...dto }),
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: 4.5 },
          _count: { id: 2 },
        }),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({}),
      },
      conversation: { findFirst: jest.fn() },
    };
    fakeReviewService = {
      analyze: jest.fn().mockResolvedValue({
        score: 0,
        isSuspicious: false,
        action: 'approve',
        reasons: [],
        details: {},
      }),
    };
    aiService = { generateText: jest.fn().mockResolvedValue('positive') };
    notificationsService = { create: jest.fn().mockResolvedValue({}) };

    service = new ReviewsService(
      prisma as unknown as PrismaService,
      fakeReviewService as unknown as FakeReviewService,
      aiService as unknown as AiService,
      notificationsService as unknown as NotificationsService,
    );
  });

  it('AC-REVIEW-001: checkReviewEligibility and create reject owner reviewing own room', async () => {
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });

    const elig = await service.checkReviewEligibility('r1', 'owner1');
    expect(elig.eligible).toBe(false);

    await expect(service.create('r1', 'owner1', dto)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('AC-REVIEW-002: checkReviewEligibility and create reject renter without conversation', async () => {
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });
    prisma.conversation.findFirst.mockResolvedValue(null);

    const elig = await service.checkReviewEligibility('r1', 'renter1');
    expect(elig.eligible).toBe(false);

    await expect(service.create('r1', 'renter1', dto)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects duplicate review by same user on same room', async () => {
    prisma.room.findUnique.mockResolvedValue({ id: 'r1', ownerId: 'owner1' });
    prisma.review.findFirst.mockResolvedValue({ id: 'rev-existing' });

    const elig = await service.checkReviewEligibility('r1', 'renter1');
    expect(elig.eligible).toBe(false);

    await expect(service.create('r1', 'renter1', dto)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('AC-REVIEW-005: rejects review when fraud action is reject without saving', async () => {
    prisma.room.findUnique.mockResolvedValue({
      id: 'r1',
      ownerId: 'owner1',
      title: 'Phòng A',
    });
    prisma.conversation.findFirst.mockResolvedValue({ id: 'conv1' });
    fakeReviewService.analyze.mockResolvedValue({
      score: 85,
      isSuspicious: true,
      action: 'reject',
      reasons: ['spam'],
      details: {},
    });

    await expect(service.create('r1', 'renter1', dto)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.review.create).not.toHaveBeenCalled();
  });

  it('AC-REVIEW-004 / AC-REVIEW-006: saves review and updates avgRating even if AI sentiment fails', async () => {
    prisma.room.findUnique.mockResolvedValue({
      id: 'r1',
      ownerId: 'owner1',
      title: 'Phòng A',
    });
    prisma.conversation.findFirst.mockResolvedValue({ id: 'conv1' });
    aiService.generateText.mockRejectedValue(new Error('Gemini 429'));
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await service.create('r1', 'renter1', dto);
    expect(res.id).toBe('rev1');
    expect(prisma.review.create).toHaveBeenCalled();
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { avgRating: 4.5, reviewCount: 2 },
    });
    errSpy.mockRestore();
  });
});
