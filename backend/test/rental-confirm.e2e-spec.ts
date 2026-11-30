import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `ENG-020` / `SCR-DASH-01` — chủ phòng xác nhận "đã thuê".
 *
 * Lỗi cũ: endpoint `confirm-rental` đã có nhưng chủ phòng **không có cách nào
 * biết** đánh giá nào đang chờ mình, nên mọi đánh giá nằm ở `CONTACTED` vĩnh
 * viễn và huy hiệu "đã thuê" (`BR-TRUST-002`) gần như không bao giờ xuất hiện.
 */
describe('Xác nhận đã thuê (ENG-020, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'matkhau123';

  let landlordToken: string;
  let renterToken: string;
  let otherLandlordToken: string;
  let roomId: string;
  let reviewId: string;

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
        fullName: 'Chủ Trọ Xác Nhận',
        email: `rental.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;

    const other = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Khác',
        email: `rental.other.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    otherLandlordToken = other.body.accessToken as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Xác Nhận',
        email: `rental.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: `Phòng kiểm xác nhận ${stamp}`,
        type: 'room',
        address: `${stamp} Võ Văn Tần, Quận 3, TP.HCM`,
        rule: 'Giữ vệ sinh',
        description:
          'Phòng sạch đẹp, an ninh, gần trung tâm, có chỗ để xe và ban công thoáng mát.',
        price: '5000000.00',
        electricityCost: '3800.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '5000000.00',
        area: 30,
        floor: 2,
        lat: 10.77,
        lng: 106.69,
      })
      .expect(201);
    roomId = room.body.id as string;

    // Đánh giá đã xác thực nhưng mới ở mức CONTACTED — tạo thẳng CSDL để không
    // phụ thuộc luồng chat (không phải việc đang kiểm)
    const review = await prisma.review.create({
      data: {
        roomId,
        reviewerId: renter.body.user.id as string,
        rating: 5,
        comment: 'Phòng đúng như mô tả, chủ thân thiện và đúng hẹn.',
        isVerified: true,
        rentalVerification: 'CONTACTED',
      },
    });
    reviewId = review.id;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: ENG-020, SCR-DASH-01
  it('AC-TRUST-050 (e2e): chủ phòng thấy đánh giá đang chờ xác nhận', async () => {
    const res = await request(http)
      .get('/reviews/rental-pending')
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(200);

    const rows = res.body as { reviewId: string; roomTitle: string }[];
    expect(rows.some((row) => row.reviewId === reviewId)).toBe(true);
  }, 30_000);

  // Chủ phòng khác không thấy đánh giá của tin không phải của mình
  it('AC-TRUST-051 (e2e): chủ phòng khác không thấy đánh giá của tin người khác', async () => {
    const res = await request(http)
      .get('/reviews/rental-pending')
      .set('Authorization', `Bearer ${otherLandlordToken}`)
      .expect(200);

    const rows = res.body as { reviewId: string }[];
    expect(rows.some((row) => row.reviewId === reviewId)).toBe(false);
  }, 30_000);

  // Người thuê không có tin nào để xác nhận -> danh sách rỗng, không 403
  it('AC-TRUST-052 (e2e): người thuê nhận danh sách rỗng, không lỗi', async () => {
    const res = await request(http)
      .get('/reviews/rental-pending')
      .set('Authorization', `Bearer ${renterToken}`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect((res.body as unknown[]).length).toBe(0);
  }, 30_000);

  // REQ: BR-TRUST-002 (xác nhận xong thì lên mức LANDLORD_CONFIRMED)
  it('AC-TRUST-053 (e2e): chủ phòng xác nhận thì mức xác minh tăng', async () => {
    await request(http)
      .post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(201);

    const row = await prisma.review.findUnique({
      where: { id: reviewId },
      select: { rentalVerification: true, landlordConfirmedAt: true },
    });
    expect(row?.rentalVerification).toBe('LANDLORD_CONFIRMED');
    expect(row?.landlordConfirmedAt).not.toBeNull();
  }, 30_000);

  // Xác nhận xong thì không còn trong hàng chờ
  it('AC-TRUST-054 (e2e): xác nhận xong thì biến khỏi hàng chờ', async () => {
    const res = await request(http)
      .get('/reviews/rental-pending')
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(200);

    const rows = res.body as { reviewId: string }[];
    expect(rows.some((row) => row.reviewId === reviewId)).toBe(false);
  }, 30_000);

  // Chủ phòng khác không xác nhận được
  it('AC-TRUST-055 (e2e): chủ phòng khác không xác nhận được (403)', async () => {
    await request(http)
      .post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`)
      .set('Authorization', `Bearer ${otherLandlordToken}`)
      .expect(403);
  }, 30_000);
});
