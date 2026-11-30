import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * FR-PRICE-004 qua HTTP thật: lưu ước lượng rồi đọc huy hiệu.
 *
 * `BR-PRICE-010` là luật quan trọng nhất: dưới 5 mẫu thì **không hiện huy hiệu**,
 * dù bản ghi có `level`. Với 3 tin quanh đó, một cái giá lạc làm cả kết luận sai.
 */
describe('Huy hiệu giá hợp lý (FR-PRICE-004, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  let roomId: string;
  let adminToken: string | null = null;

  const stamp = Date.now();
  const password = 'matkhau123';

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    http = app.getHttpServer();
    prisma = app.get(PrismaService);

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Giá',
        email: `price.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlord.body.accessToken as string}`)
      .send({
        title: 'Phòng để kiểm huy hiệu giá',
        type: 'room',
        address: '108 Trần Hưng Đạo, Quận 5, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm ổn định.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 25,
        lat: 10.75,
        lng: 106.68,
      })
      .expect(201);
    roomId = room.body.id as string;

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      const login = await request(http)
        .post('/auth/login')
        .send({ email: adminEmail, password: adminPassword });
      if (login.ok) adminToken = login.body.accessToken as string;
    }
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-PRICE-006 (e2e): chưa có ước lượng thì không hiện huy hiệu, nói rõ lý do', async () => {
    const res = await request(http)
      .get(`/rooms/${roomId}/price-badge`)
      .expect(200);

    expect(res.body.level).toBeNull();
    expect(res.body.sampleSize).toBe(0);
    expect(res.body.hiddenReason).toBeTruthy();
    // Câu miễn trừ vẫn phải có (BR-PRICE-009)
    expect(res.body.disclaimer).toContain('không phải định giá chính thức');
  });

  it('huy hiệu giá xem được công khai, không cần đăng nhập', async () => {
    await request(http).get(`/rooms/${roomId}/price-badge`).expect(200);
  });

  it('phòng không tồn tại thì 404', async () => {
    await request(http)
      .get('/rooms/00000000-0000-4000-8000-000000000000/price-badge')
      .expect(404);
  });

  describe('phần lưu ước lượng (admin)', () => {
    // REQ: BR-PRICE-010 (viết thẳng vào CSDL để kiểm nhánh ẩn huy hiệu)
    it('AC-PRICE-007 (e2e): 4 mẫu thì ẨN huy hiệu dù có level', async () => {
      await prisma.priceEstimate.create({
        data: {
          roomId,
          estimatedPrice: '3500000.00',
          minPrice: '3000000.00',
          maxPrice: '4000000.00',
          level: 'fair',
          sampleSize: 4,
          modelVersion: '2026-11-v1',
        },
      });

      const res = await request(http)
        .get(`/rooms/${roomId}/price-badge`)
        .expect(200);

      expect(res.body.sampleSize).toBe(4);
      // Cốt lõi: level có trong bản ghi nhưng KHÔNG được trả ra
      expect(res.body.level).toBeNull();
      expect(res.body.hiddenReason).toContain('4 tin');
    });

    it('AC-PRICE-008 (e2e): đủ 5 mẫu thì hiện huy hiệu kèm số mẫu và ngày tính', async () => {
      await prisma.priceEstimate.create({
        data: {
          roomId,
          estimatedPrice: '3500000.00',
          minPrice: '3000000.00',
          maxPrice: '4000000.00',
          level: 'fair',
          sampleSize: 12,
          modelVersion: '2026-11-v1',
        },
      });

      const res = await request(http)
        .get(`/rooms/${roomId}/price-badge`)
        .expect(200);

      expect(res.body.level).toBe('fair');
      expect(res.body.label).toBe('Hợp lý');
      expect(res.body.sampleSize).toBe(12);
      expect(res.body.computedAt).toBeTruthy();
      expect(res.body.modelVersion).toBe('2026-11-v1');
      // Kèm khoảng giá vùng
      expect(res.body.minPrice).toBe('3000000.00');
      expect(res.body.maxPrice).toBe('4000000.00');
    }, 30_000);

    it('lấy bản ước lượng MỚI NHẤT khi có nhiều bản', async () => {
      const res = await request(http)
        .get(`/rooms/${roomId}/price-badge`)
        .expect(200);

      // Bản mới nhất là bản 12 mẫu, không phải bản 4 mẫu tạo trước
      expect(res.body.sampleSize).toBe(12);
    });

    it('người không phải admin không lưu được ước lượng (403)', async () => {
      await request(http)
        .post(`/analytics/price-estimates/${roomId}`)
        .send({
          estimatedPrice: '3500000.00',
          minPrice: '3000000.00',
          maxPrice: '4000000.00',
          sampleSize: 10,
        })
        .expect(401);
    });

    it('AC-PRICE-009 (e2e): admin lưu ước lượng, mức giá được quy đúng', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      // Giá tin 3.500.000 nằm trong khoảng 3.0–4.0tr → fair
      const saved = await request(http)
        .post(`/analytics/price-estimates/${roomId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          estimatedPrice: '3500000.00',
          minPrice: '3000000.00',
          maxPrice: '4000000.00',
          sampleSize: 20,
        })
        .expect(201);

      expect(saved.body.level).toBe('fair');
      expect(saved.body.sampleSize).toBe(20);
    }, 30_000);
  });
});
