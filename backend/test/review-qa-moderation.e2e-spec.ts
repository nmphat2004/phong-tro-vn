import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `BR-ADMIN-007` / `BR-REVIEW-013` qua HTTP thật: hỏi → admin duyệt → hiện.
 *
 * **Lỗ hổng đã sửa:** câu hỏi lưu `PENDING`, `GET /reviews/:id/questions` chỉ
 * trả `APPROVED`, API duyệt có — nhưng **không có route nào để admin tìm ra câu
 * đang chờ**. Nên câu hỏi nằm `PENDING` vĩnh viễn và không ai thấy câu trả lời.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Duyệt hỏi đáp đánh giá (BR-ADMIN-007, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'matkhau123';

  let landlordToken: string;
  let renterToken: string;
  let adminToken: string;
  let reviewId: string;
  let questionId: string;
  let roomId: string;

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

    // Chủ phòng + tin
    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Hỏi Đáp',
        email: `qa.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: `Phòng kiểm hỏi đáp ${stamp}`,
        type: 'room',
        address: `${stamp} Lê Lợi, Quận 1, TP.HCM`,
        rule: 'Giữ vệ sinh',
        description:
          'Phòng sạch sẽ thoáng mát có cửa sổ lớn, gần chợ và trường học, an ninh tốt.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 20,
        floor: 1,
        lat: 10.77,
        lng: 106.7,
      })
      .expect(201);
    roomId = room.body.id as string;

    // Người thuê
    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Hỏi Đáp',
        email: `qa.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;

    // Đánh giá đã xác thực — tạo thẳng CSDL cho gọn, đây không phải việc đang kiểm
    const review = await prisma.review.create({
      data: {
        roomId,
        reviewerId: renter.body.user.id as string,
        rating: 5,
        comment: 'Phòng tốt, chủ thân thiện và đúng như mô tả ban đầu.',
        isVerified: true,
      },
    });
    reviewId = review.id;

    // Admin
    const admin = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Admin Hỏi Đáp',
        email: `qa.admin.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.user.id as string },
      data: {
        role: 'ADMIN',
        capabilities: ['review.moderate', 'room.moderate'],
      },
    });
    const adminLogin = await request(http)
      .post('/auth/login')
      .send({ email: `qa.admin.${stamp}@example.com`, password })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: BR-REVIEW-013 (câu hỏi mới nằm PENDING, chưa hiện công khai)
  it('AC-QA-030 (e2e): câu hỏi mới KHÔNG hiện công khai', async () => {
    const asked = await request(http)
      .post(`/reviews/${reviewId}/questions`)
      .set('Authorization', `Bearer ${renterToken}`)
      .send({ content: 'Phòng này cách âm thế nào ạ?' })
      .expect(201);
    questionId = asked.body.id as string;
    expect(asked.body.status).toBe('PENDING');

    const publicList = await request(http)
      .get(`/reviews/${reviewId}/questions`)
      .expect(200);
    expect(publicList.body).toEqual([]);
  }, 30_000);

  // REQ: BR-ADMIN-007 (admin tìm được câu đang chờ — route này trước đây KHÔNG có)
  it('AC-QA-031 (e2e): admin thấy câu hỏi trong hàng duyệt', async () => {
    const queue = await request(http)
      .get('/reviews/queue')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(queue.body.meta.status).toBe('PENDING');
    const ids = (queue.body.data as { id: string; kind: string }[]).map(
      (row) => row.id,
    );
    expect(ids).toContain(questionId);
  }, 30_000);

  // Người dùng thường không vào được hàng duyệt
  it('AC-QA-032 (e2e): người dùng thường không xem được hàng duyệt (403)', async () => {
    await request(http)
      .get('/reviews/queue')
      .set('Authorization', `Bearer ${renterToken}`)
      .expect(403);
  });

  // REQ: BR-ADMIN-007 (duyệt xong thì hiện công khai)
  it('AC-QA-033 (e2e): admin duyệt thì câu hỏi hiện công khai', async () => {
    await request(http)
      .put(`/questions/${questionId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' })
      .expect(200);

    const publicList = await request(http)
      .get(`/reviews/${reviewId}/questions`)
      .expect(200);

    const ids = (publicList.body as { id: string }[]).map((row) => row.id);
    expect(ids).toContain(questionId);
  }, 30_000);

  it('AC-QA-034 (e2e): trả lời cũng phải chờ duyệt rồi mới hiện', async () => {
    const answered = await request(http)
      .post(`/questions/${questionId}/answers`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({ content: 'Cách âm khá tốt, mình ở tầng 3 không nghe gì.' })
      .expect(201);
    const answerId = answered.body.id as string;

    // Chưa duyệt thì chưa hiện
    const before = await request(http)
      .get(`/reviews/${reviewId}/questions`)
      .expect(200);
    const beforeQuestion = (
      before.body as { id: string; answers: unknown[] }[]
    ).find((row) => row.id === questionId);
    expect(beforeQuestion?.answers).toEqual([]);

    await request(http)
      .put(`/answers/${answerId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' })
      .expect(200);

    const after = await request(http)
      .get(`/reviews/${reviewId}/questions`)
      .expect(200);
    const afterQuestion = (
      after.body as { id: string; answers: { id: string }[] }[]
    ).find((row) => row.id === questionId);
    expect(afterQuestion?.answers.map((row) => row.id)).toContain(answerId);
  }, 30_000);
});
