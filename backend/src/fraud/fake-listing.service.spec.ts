import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { FakeListingService } from './fake-listing.service';

describe('FakeListingService (ENG-003)', () => {
  let service: FakeListingService;
  let prisma: {
    room: {
      findUnique: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
    roomImage: { findMany: jest.Mock };
    notification: { findFirst: jest.Mock };
  };
  let notifications: { create: jest.Mock };

  const oldDate = new Date('2025-01-01T00:00:00.000Z');
  const roomDate = new Date('2026-06-01T12:00:00.000Z');

  function makeRoom(overrides: Record<string, unknown> = {}) {
    return {
      id: 'room1',
      ownerId: 'owner1',
      title: 'Phòng trọ thoáng mát gần trường',
      description:
        'Phòng rộng rãi, có cửa sổ, giờ giấc tự do, an ninh tốt và gần chợ.',
      address: '123 Đường 3/2, Quận 10, TP.HCM',
      type: 'room',
      area: 20,
      price: 3500000,
      lat: 10.77,
      lng: 106.66,
      status: 'AVAILABLE',
      createdAt: roomDate,
      owner: { id: 'owner1', createdAt: oldDate },
      images: [
        { contentHash: 'h1' },
        { contentHash: 'h2' },
        { contentHash: 'h3' },
      ],
      amenities: [],
      reviews: [],
      ...overrides,
    };
  }

  beforeEach(() => {
    prisma = {
      room: {
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({}),
      },
      roomImage: { findMany: jest.fn().mockResolvedValue([]) },
      notification: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    notifications = { create: jest.fn().mockResolvedValue({}) };
    service = new FakeListingService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
    );
  });

  it('AC-FRAUD-001: threshold 60 -> flag (PENDING) and 80 -> reject (HIDDEN)', async () => {
    // 60 pts: duplicateImages from different owner (+60) -> flag
    prisma.room.findUnique.mockResolvedValue(makeRoom());
    prisma.roomImage.findMany.mockResolvedValue([
      {
        contentHash: 'h1',
        roomId: 'otherRoom',
        room: { title: 'Other', ownerId: 'owner2' },
      },
    ]);

    const flagRes = await service.analyzeRoom('room1', false);
    expect(flagRes.score).toBe(60);
    expect(flagRes.action).toBe('flag');

    // +25 newAccount (< 24h) -> 85 -> reject
    prisma.room.findUnique.mockResolvedValue(
      makeRoom({
        owner: {
          id: 'owner1',
          createdAt: new Date(roomDate.getTime() - 3600000),
        },
      }),
    );
    const rejectRes = await service.analyzeRoom('room1', false);
    expect(rejectRes.score).toBe(85);
    expect(rejectRes.action).toBe('reject');
  });

  it('AC-FRAUD-002: caps accumulated score at 100', async () => {
    prisma.room.findUnique.mockResolvedValue(
      makeRoom({
        title: 'Phòng siêu rẻ miễn phí',
        description: 'Ngắn',
        images: [{ contentHash: 'h1' }],
        lat: null,
        lng: null,
        owner: {
          id: 'owner1',
          createdAt: new Date(roomDate.getTime() - 3600000),
        },
      }),
    );
    prisma.room.count.mockResolvedValue(12);
    prisma.roomImage.findMany.mockResolvedValue([
      {
        contentHash: 'h1',
        roomId: 'otherRoom',
        room: { title: 'Other', ownerId: 'owner2' },
      },
    ]);

    const res = await service.analyzeRoom('room1', false);
    expect(res.score).toBe(100);
    expect(res.action).toBe('reject');
  });

  it('AC-FRAUD-003 / BR-FRAUD-005: preserves RENTED when clean, hides to HIDDEN when >= 80', async () => {
    prisma.room.findUnique.mockResolvedValue(makeRoom({ status: 'RENTED' }));
    const cleanRes = await service.analyzeRoom('room1', true);
    expect(cleanRes.score).toBe(0);
    expect(prisma.room.update).not.toHaveBeenCalled();

    prisma.room.findUnique.mockResolvedValue(
      makeRoom({
        status: 'RENTED',
        owner: {
          id: 'owner1',
          createdAt: new Date(roomDate.getTime() - 3600000),
        },
      }),
    );
    prisma.roomImage.findMany.mockResolvedValue([
      {
        contentHash: 'h1',
        roomId: 'otherRoom',
        room: { title: 'Other', ownerId: 'owner2' },
      },
    ]);
    await service.analyzeRoom('room1', true);
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room1' },
      data: { status: 'HIDDEN' },
    });
  });

  it('AC-FRAUD-004: priceAnomaly adds 25 when >50% below avg, 0 at exact 50% or <3 samples', async () => {
    prisma.room.findUnique.mockResolvedValue(makeRoom({ price: 1_900_000 }));
    prisma.room.findMany.mockResolvedValue([
      { price: 4_000_000 },
      { price: 4_000_000 },
      { price: 4_000_000 },
    ]);
    const lowRes = await service.analyzeRoom('room1', false);
    expect(lowRes.details.priceAnomaly).toBe(25);

    prisma.room.findUnique.mockResolvedValue(makeRoom({ price: 2_000_000 }));
    const exactHalf = await service.analyzeRoom('room1', false);
    expect(exactHalf.details.priceAnomaly).toBe(0);

    prisma.room.findMany.mockResolvedValue([
      { price: 4_000_000 },
      { price: 4_000_000 },
    ]);
    prisma.room.findUnique.mockResolvedValue(makeRoom({ price: 1_000_000 }));
    const tooFew = await service.analyzeRoom('room1', false);
    expect(tooFew.details.priceAnomaly).toBe(0);
  });

  it('AC-FRAUD-005 / AC-FRAUD-006 / BR-FRAUD-007: skips duplicate notification of same type', async () => {
    prisma.room.findUnique.mockResolvedValue(makeRoom({ status: 'AVAILABLE' }));
    prisma.roomImage.findMany.mockResolvedValue([
      {
        contentHash: 'h1',
        roomId: 'otherRoom',
        room: { title: 'Other', ownerId: 'owner2' },
      },
    ]);
    prisma.notification.findFirst.mockResolvedValue({
      type: 'ROOM_PENDING_FRAUD',
    });

    const res = await service.analyzeRoom('room1', true);
    expect(res.details.duplicateImages).toBe(60);
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room1' },
      data: { status: 'PENDING' },
    });
    expect(notifications.create).not.toHaveBeenCalled();
  });
});
