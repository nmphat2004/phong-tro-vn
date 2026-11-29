import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MAX_BADGE_BATCH,
  PriceEstimateService,
} from './price-estimate.service';

/**
 * `ENG-026` — huy hiệu giá cho nhiều tin trong một lượt.
 *
 * Vì sao cần: trang danh sách `/rooms` hiện 12 tin. Gọi endpoint lẻ 12 lần là 12
 * request cho một màn; còn không gọi thì `FR-PRICE-004` chỉ hiện được ở trang chi
 * tiết — đúng lúc người thuê cần biết nhất là khi đang lướt danh sách.
 */
describe('PriceEstimateService.getBadges (ENG-026)', () => {
  /**
   * Một bản ước lượng đủ mẫu (>= 5) và một bản thiếu mẫu.
   *
   * Ba cột tiền trong CSDL là `Decimal`, không phải `string` — `buildPriceBadge`
   * gọi `.toFixed(2)` trên chúng. Mock bằng `Prisma.Decimal` để test phản ánh
   * đúng kiểu thật (mock bằng string thì test "xanh" mà code thật vỡ).
   */
  function estimate(roomId: string, sampleSize: number) {
    return {
      roomId,
      estimatedPrice: new Prisma.Decimal('3500000.00'),
      minPrice: new Prisma.Decimal('3000000.00'),
      maxPrice: new Prisma.Decimal('4000000.00'),
      sampleSize,
      computedAt: new Date('2026-11-29T00:00:00Z'),
    };
  }

  function makePrisma(options: { rooms: string[]; estimates: unknown[] }) {
    return {
      room: {
        findMany: jest
          .fn()
          .mockResolvedValue(options.rooms.map((id) => ({ id }))),
      },
      priceEstimate: {
        findMany: jest.fn().mockResolvedValue(options.estimates),
      },
    } as unknown as PrismaService;
  }

  it('AC-PRICE-020: trả huy hiệu cho từng tin, đủ mẫu mới có nhãn', async () => {
    const prisma = makePrisma({
      rooms: ['r1', 'r2'],
      estimates: [estimate('r1', 12)],
    });
    const service = new PriceEstimateService(prisma);

    const result = await service.getBadges(['r1', 'r2']);

    expect(result).toHaveLength(2);
    const r1 = result.find((row) => row.roomId === 'r1');
    const r2 = result.find((row) => row.roomId === 'r2');
    // r1 có 12 mẫu -> có nhãn
    expect(r1?.level).not.toBeNull();
    // r2 không có bản ước lượng -> level null + lý do (BR-PRICE-010)
    expect(r2?.level).toBeNull();
    expect(r2?.hiddenReason).toBeTruthy();
  });

  // BR-PRICE-010: dưới 5 mẫu thì ẩn nhãn, KHÔNG hiện điểm
  it('AC-PRICE-021: tin dưới 5 mẫu không có nhãn nhưng vẫn có mặt', async () => {
    const prisma = makePrisma({
      rooms: ['r1'],
      estimates: [estimate('r1', 3)],
    });
    const service = new PriceEstimateService(prisma);

    const result = await service.getBadges(['r1']);

    expect(result).toHaveLength(1);
    expect(result[0].level).toBeNull();
    expect(result[0].sampleSize).toBe(3);
  });

  // Không được để một tham số tuỳ ý kéo cả bảng
  it('AC-PRICE-022: chặn số tin mỗi lượt và bỏ id trùng', async () => {
    const many = Array.from({ length: 80 }, (_, index) => `r${index}`);
    const prisma = makePrisma({ rooms: many, estimates: [] });
    const service = new PriceEstimateService(prisma);

    await service.getBadges([...many, ...many]);

    const call = (prisma as unknown as { room: { findMany: jest.Mock } }).room
      .findMany.mock.calls[0][0] as { where: { id: { in: string[] } } };
    expect(call.where.id.in.length).toBe(MAX_BADGE_BATCH);
  });

  // Tin đã xoá mềm không được có huy hiệu
  it('AC-PRICE-023: chỉ trả tin còn tồn tại', async () => {
    const prisma = makePrisma({
      // r2 không có trong danh sách room -> đã xoá hoặc không tồn tại
      rooms: ['r1'],
      estimates: [estimate('r1', 10)],
    });
    const service = new PriceEstimateService(prisma);

    const result = await service.getBadges(['r1', 'r2']);

    expect(result.map((row) => row.roomId)).toEqual(['r1']);
  });

  it('AC-PRICE-024: không có id nào thì không truy vấn', async () => {
    const prisma = makePrisma({ rooms: [], estimates: [] });
    const service = new PriceEstimateService(prisma);

    const result = await service.getBadges([]);

    expect(result).toEqual([]);
    const findMany = (prisma as unknown as { room: { findMany: jest.Mock } })
      .room.findMany;
    expect(findMany).not.toHaveBeenCalled();
  });
});
