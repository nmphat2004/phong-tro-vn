import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * BR-FRAUD-001 qua HTTP thật: đánh giá từ tài khoản vừa tạo, toàn 5 sao, nội
 * dung ngắn bị máy chấm chặn và API trả 400.
 *
 * Suite này **không** đặt `FRAUD_*_SCORE`, nên dùng ngưỡng mặc định (60/80).
 * Tài khoản mới bị phạt `accountUnderDay` 30 + `reviewWithinHour` 25 +
 * `allFiveStar` 15 = 70 ≥ 60 → gắn cờ; cộng `shortComment` 10 = 80 ≥ 80 → chặn.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Máy chấm chặn đánh giá bất thường (BR-FRAUD-001, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let renterToken: string;
  let roomId: string;

  const stamp = Date.now();
  const password = 'matkhau123';

  beforeAll(async () => {
    // Dùng ngưỡng mặc định. Jest chạy mỗi file test trong tiến trình riêng nên
    // không giẫm lên suite khác; vẫn xoá cho chắc nếu chạy trong cùng tiến trình.
    delete process.env.FRAUD_REJECT_SCORE;
    delete process.env.FRAUD_FLAG_SCORE;

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    http = app.getHttpServer();

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Fraud',
        email: `fraud.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Mới',
        email: `fraud.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlord.body.accessToken as string}`)
      .send({
        title: 'Phòng để kiểm máy chấm gian lận',
        type: 'room',
        address: '77 Nguyễn Huệ, Quận 1, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng sạch sẽ, gần trung tâm, thuận tiện đi lại, an ninh bảo đảm cho người thuê.',
        price: '5000000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '5000000.00',
        area: 30,
        lat: 10.77,
        lng: 106.7,
      })
      .expect(201);
    roomId = room.body.id as string;

    // Phải liên hệ chủ phòng trước mới đánh giá được (BR-REVIEW-002)
    await request(http)
      .post('/chat/conversations')
      .set('Authorization', `Bearer ${renterToken}`)
      .send({ roomId, content: 'Phòng còn trống không ạ?' })
      .expect(201);
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-FRAUD-015 (e2e): đánh giá 5 sao, nội dung ngắn từ tài khoản mới bị chặn 400', async () => {
    const res = await request(http)
      .post(`/rooms/${roomId}/reviews`)
      .set('Authorization', `Bearer ${renterToken}`)
      .send({
        rating: 5,
        cleanRating: 5,
        securityRating: 5,
        locationRating: 5,
        landlordRating: 5,
        comment: 'Tốt',
      });

    expect(res.status).toBe(400);
    expect(String((res.body as { message?: string }).message)).toMatch(
      /không hợp lệ/i,
    );
  });
});
