import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';
import { PriceEstimatorService } from './price-estimator.service';

describe('PriceEstimatorService (ENG-003)', () => {
  let service: PriceEstimatorService;
  let prisma: { room: { findMany: jest.Mock } };
  let aiService: { generateText: jest.Mock };

  beforeEach(() => {
    prisma = { room: { findMany: jest.fn().mockResolvedValue([]) } };
    aiService = { generateText: jest.fn().mockResolvedValue(null) };
    service = new PriceEstimatorService(
      prisma as unknown as PrismaService,
      aiService as unknown as AiService,
    );
  });

  it('AC-ANALYTICS-001 / BR-PRICE-001: uses default coefficients (method ai) when < 5 samples', async () => {
    prisma.room.findMany.mockResolvedValue([
      { price: 3_000_000, area: 20, floor: 2, amenities: [] },
      { price: 3_200_000, area: 22, floor: 2, amenities: [] },
      { price: 3_400_000, area: 24, floor: 3, amenities: [] },
      { price: 3_500_000, area: 25, floor: 3, amenities: [] },
    ]);

    const res = await service.estimate(20, 2, 2, '10 Lý Thường Kiệt, Quận 10');
    expect(res.method).toBe('ai');
    expect(res.similarRoomsCount).toBe(4);
    expect(res.estimatedPrice).toBeGreaterThanOrEqual(500_000);
    expect(res.estimatedPrice).toBeLessThanOrEqual(50_000_000);
  });

  it('AC-ANALYTICS-002 / BR-PRICE-002: removes extreme outlier via 1.5*IQR when >= 4 samples', async () => {
    const samples = [
      { price: 3_000_000, area: 20, floor: 1, amenities: [] },
      { price: 3_200_000, area: 22, floor: 2, amenities: [] },
      { price: 3_300_000, area: 23, floor: 2, amenities: [] },
      { price: 3_400_000, area: 24, floor: 3, amenities: [] },
      { price: 3_500_000, area: 25, floor: 3, amenities: [] },
      { price: 45_000_000, area: 25, floor: 3, amenities: [] }, // extreme outlier
    ];
    prisma.room.findMany.mockResolvedValue(samples);

    const res = await service.estimate(22, 0, 2, 'Quận 10, TP.HCM');
    expect(res.similarRoomsCount).toBe(5);
    expect(res.method).toBe('ols');
  });

  it('AC-ANALYTICS-003 / BR-PRICE-003: clamps AI adjustment to ±30% around OLS estimate', async () => {
    const samples = [
      { price: 3_000_000, area: 20, floor: 1, amenities: [] },
      { price: 3_200_000, area: 22, floor: 2, amenities: [{ id: '1' }] },
      {
        price: 3_400_000,
        area: 24,
        floor: 3,
        amenities: [{ id: '1' }, { id: '2' }],
      },
      { price: 3_600_000, area: 26, floor: 2, amenities: [{ id: '1' }] },
      {
        price: 3_800_000,
        area: 28,
        floor: 4,
        amenities: [{ id: '1' }, { id: '2' }],
      },
    ];
    prisma.room.findMany.mockResolvedValue(samples);

    // Baseline OLS without AI
    const baseline = await service.estimate(24, 1, 2, 'Quận 10, TP.HCM');

    // AI tries +200% (way above +30%)
    aiService.generateText.mockResolvedValue(
      JSON.stringify({
        adjustedPrice: baseline.estimatedPrice * 3,
        insight: 'test',
      }),
    );
    const hybrid = await service.estimate(24, 1, 2, 'Quận 10, TP.HCM');

    expect(hybrid.method).toBe('hybrid');
    // For 5-9 samples with matchedDistrict, aiWeight = 0.3, clampedAI = 1.3 * ols
    const expected = Math.round(
      baseline.estimatedPrice * 0.7 + baseline.estimatedPrice * 1.3 * 0.3,
    );
    expect(hybrid.estimatedPrice).toBe(expected);
  });

  it('AC-ANALYTICS-004 / BR-PRICE-005: clamps estimate within 500,000..50,000,000 VND', async () => {
    aiService.generateText.mockResolvedValue(
      JSON.stringify({ adjustedPrice: 100_000_000, insight: 'quá cao' }),
    );
    const highRes = await service.estimate(20, 0, 1, 'Quận 10');
    expect(highRes.estimatedPrice).toBe(50_000_000);

    aiService.generateText.mockResolvedValue(
      JSON.stringify({ adjustedPrice: 100_000, insight: 'quá thấp' }),
    );
    const lowRes = await service.estimate(10, 0, 1, 'Quận 1');
    expect(lowRes.estimatedPrice).toBe(500_000);
  });

  it('AC-ANALYTICS-005 / BR-PRICE-006: classifies currentPriceStatus low/fair/high/very_high', async () => {
    const base = await service.estimate(20, 2, 2, 'Quận 10');
    const low = await service.estimate(
      20,
      2,
      2,
      'Quận 10',
      Math.round(base.estimatedPrice * 0.7),
    );
    const fair = await service.estimate(
      20,
      2,
      2,
      'Quận 10',
      base.estimatedPrice,
    );
    const high = await service.estimate(
      20,
      2,
      2,
      'Quận 10',
      Math.round(base.estimatedPrice * 1.25),
    );
    const veryHigh = await service.estimate(
      20,
      2,
      2,
      'Quận 10',
      Math.round(base.estimatedPrice * 1.5),
    );

    expect(low.currentPriceStatus).toBe('low');
    expect(fair.currentPriceStatus).toBe('fair');
    expect(high.currentPriceStatus).toBe('high');
    expect(veryHigh.currentPriceStatus).toBe('very_high');
  });
});
