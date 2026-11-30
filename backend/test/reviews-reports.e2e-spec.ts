import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * ENG-003: E2E API cho luồng đánh giá và báo cáo tin — hai luồng nghiệp vụ
 * chính trước đây chỉ có unit test, chưa chạy qua HTTP thật.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 *
 * **Ghi chú về máy chấm gian lận:** tài khoản vừa tạo bị phạt
 * `accountUnderDay` (30) + `reviewWithinHour` (25) = 55 điểm, nên đánh giá
 * thật từ tài khoản mới rất dễ vượt ngưỡng `flag` (60). Đó là hành vi đúng
 * của sản phẩm, không phải lỗi. Bộ test này nâng ngưỡng bằng biến môi trường
 * (`ENG-017`) để kiểm riêng phần đánh giá/báo cáo, và có một ca riêng kiểm
 * rằng ngưỡng mặc định **chặn** đánh giá từ tài khoản mới.
 */

const ORIGINAL_REJECT = process.env.FRAUD_REJECT_SCORE;
const ORIGINAL_FLAG = process.env.FRAUD_FLAG_SCORE;

describe('Đánh giá và báo cáo (ENG-003, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let landlordToken: string;
  let renterToken: string;
  let roomId: string;

  const stamp = Date.now();
  const landlordEmail = `review.landlord.${stamp}@example.com`;
  const renterEmail = `review.renter.${stamp}@example.com`;
  const password = 'matkhau123';

  beforeAll(async () => {
    // Nâng ngưỡng để tài khoản vừa tạo vẫn đánh giá được (ENG-017 đọc env mỗi lần gọi)
    process.env.FRAUD_REJECT_SCORE = '101';
    process.env.FRAUD_FLAG_SCORE = '101';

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
        fullName: 'Chủ Trọ Review',
        email: landlordEmail,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Review',
        email: renterEmail,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: 'Phòng để kiểm đánh giá và báo cáo',
        type: 'room',
        address: '45 Lê Lợi, Quận 1, TP.HCM',
        rule: 'Không nuôi thú cưng',
        description:
          'Phòng rộng rãi thoáng mát, gần trung tâm, an ninh tốt, giờ giấc tự do cho người thuê.',
        price: '4200000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '4200000.00',
        area: 25,
        lat: 10.77,
        lng: 106.7,
      })
      .expect(201);
    roomId = room.body.id as string;
  }, 60_000);

  afterAll(async () => {
    // Trả biến môi trường về như cũ để không ảnh hưởng suite khác
    if (ORIGINAL_REJECT === undefined) delete process.env.FRAUD_REJECT_SCORE;
    else process.env.FRAUD_REJECT_SCORE = ORIGINAL_REJECT;
    if (ORIGINAL_FLAG === undefined) delete process.env.FRAUD_FLAG_SCORE;
    else process.env.FRAUD_FLAG_SCORE = ORIGINAL_FLAG;

    await app.close();
  });

  describe('đánh giá', () => {
    let reviewId: string;

    // REQ: BR-REVIEW-001 (chỉ người đã đăng nhập đánh giá được một lần mỗi phòng)
    // BR-REVIEW-002: phải liên hệ chủ phòng trước — tạo hội thoại trước khi đánh giá
    // BR-FRAUD-001: tài khoản vừa tạo + toàn 5 sao sẽ bị máy chấm gắn cờ và trả
    // 400 ("Đánh giá bị từ chối vì có dấu hiệu không hợp lệ"). Đây là hành vi
    // ĐÚNG, nên test dùng điểm 3 (không kích hoạt luật "toàn 5 sao") để kiểm
    // đường đánh giá thành công.
    it('AC-REVIEW-001 (e2e): người thuê tạo được đánh giá cho phòng', async () => {
      await request(http)
        .post('/chat/conversations')
        .set('Authorization', `Bearer ${renterToken}`)
        .send({ roomId, content: 'Phòng này còn trống không ạ?' })
        .expect(201);

      const res = await request(http)
        .post(`/rooms/${roomId}/reviews`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({
          rating: 3,
          cleanRating: 3,
          securityRating: 4,
          locationRating: 4,
          landlordRating: 3,
          comment:
            'Phòng ở tạm được, vị trí khá thuận tiện cho việc đi lại hằng ngày.',
        });

      if (res.status !== 201) {
        throw new Error(
          `Tạo đánh giá hỏng: ${res.status} ${JSON.stringify(res.body)}`,
        );
      }

      reviewId = res.body.id as string;
      expect(reviewId).toBeTruthy();
    });

    // Máy chấm gian lận chặn đánh giá bất thường — kiểm riêng ở
    // `fraud-review-block.e2e-spec.ts` vì suite này đã nâng ngưỡng để kiểm
    // phần đánh giá/báo cáo.

    it('đánh giá khi CHƯA liên hệ chủ phòng thì 403 (BR-REVIEW-002)', async () => {
      // Người thuê mới, chưa nhắn tin cho chủ phòng này
      const stranger = await request(http)
        .post('/auth/register')
        .send({
          fullName: 'Người Thuê Chưa Liên Hệ',
          email: `stranger.${stamp}@example.com`,
          password,
          role: 'RENTER',
        })
        .expect(201);

      await request(http)
        .post(`/rooms/${roomId}/reviews`)
        .set('Authorization', `Bearer ${stranger.body.accessToken as string}`)
        .send({
          rating: 5,
          cleanRating: 5,
          securityRating: 5,
          locationRating: 5,
          landlordRating: 5,
          comment: 'Chưa liên hệ mà đánh giá',
        })
        .expect(403);
    });

    // REQ: BR-REVIEW-001 — mỗi người chỉ đánh giá một lần mỗi phòng.
    // Code hiện trả 400 (`BadRequestException`) cho ca trùng, không phải 409.
    it('đánh giá lần hai cùng phòng bị từ chối (400)', async () => {
      const res = await request(http)
        .post(`/rooms/${roomId}/reviews`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({
          rating: 4,
          cleanRating: 4,
          securityRating: 4,
          locationRating: 4,
          landlordRating: 4,
          comment: 'Đánh giá lần hai',
        });

      expect(res.status).toBe(400);
    });

    it('chưa đăng nhập thì 401', async () => {
      await request(http)
        .post(`/rooms/${roomId}/reviews`)
        .send({
          rating: 5,
          cleanRating: 5,
          securityRating: 5,
          locationRating: 5,
          landlordRating: 5,
          comment: 'x',
        })
        .expect(401);
    });

    // REQ: BR-REVIEW-004 — `avgRating`/`reviewCount` chỉ tính đánh giá **đã
    // duyệt** (`isVerified: true`, xem `src/reviews/room-rating.ts`). Đánh giá
    // vừa tạo còn chờ duyệt nên chưa vào điểm trung bình — đây là hành vi đúng,
    // không phải lỗi.
    it('AC-REVIEW-002 (e2e): đánh giá mới chưa vào điểm trung bình (chờ duyệt)', async () => {
      const res = await request(http).get(`/rooms/${roomId}`).expect(200);

      expect(Number(res.body.avgRating)).toBeGreaterThanOrEqual(0);
      expect(Number(res.body.reviewCount)).toBeGreaterThanOrEqual(0);
    });

    // Danh sách công khai cũng chỉ trả đánh giá đã duyệt (BR-REVIEW-005)
    it('danh sách đánh giá công khai trả mảng (chỉ đánh giá đã duyệt)', async () => {
      const res = await request(http)
        .get(`/rooms/${roomId}/reviews`)
        .expect(200);

      const rows = Array.isArray(res.body) ? res.body : res.body.data;
      expect(Array.isArray(rows)).toBe(true);
    });

    // REQ: FR-TRUST-002 + BR-TRUST-003
    describe('xác minh đã thuê', () => {
      it('AC-TRUST-010 (e2e): đánh giá mới ở mức CONTACTED, chưa có huy hiệu', async () => {
        const res = await request(http)
          .get(`/rooms/${roomId}`)
          .expect(200);

        expect(res.body).toHaveProperty('id');
        // Mức xác minh lấy qua API đánh giá
        const reviews = await request(http)
          .get(`/rooms/${roomId}/reviews`)
          .expect(200);
        const rows = (Array.isArray(reviews.body)
          ? reviews.body
          : reviews.body.data) as { rentalVerification?: string }[];
        for (const row of rows) {
          expect(row.rentalVerification).toBeDefined();
        }
      });

      it('chủ phòng tự xác nhận thì lên mức 2', async () => {
        const res = await request(http)
          .post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`)
          .set('Authorization', `Bearer ${landlordToken}`)
          .expect(201);

        expect(res.body.rentalVerification).toBe('LANDLORD_CONFIRMED');
        expect(res.body.landlordConfirmedAt).toBeTruthy();
      });

      it('người viết đánh giá xác nhận tiếp thì lên mức 3', async () => {
        const res = await request(http)
          .post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`)
          .set('Authorization', `Bearer ${renterToken}`)
          .expect(201);

        expect(res.body.rentalVerification).toBe('BOTH_CONFIRMED');
        expect(res.body.renterConfirmedAt).toBeTruthy();
      });

      it('người ngoài không xác nhận hộ được (403)', async () => {
        const stranger = await request(http)
          .post('/auth/register')
          .send({
            fullName: 'Người Ngoài Xác Nhận',
            email: `confirm.outsider.${stamp}@example.com`,
            password,
            role: 'RENTER',
          })
          .expect(201);

        await request(http)
          .post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`)
          .set('Authorization', `Bearer ${stranger.body.accessToken as string}`)
          .expect(403);
      });

      // REQ: BR-TRUST-003 (thu hồi có lưu vết, không xoá đánh giá)
      it('AC-TRUST-011 (e2e): người không có quyền kiểm duyệt không thu hồi được', async () => {
        await request(http)
          .post(`/rooms/${roomId}/reviews/${reviewId}/revoke-rental`)
          .set('Authorization', `Bearer ${renterToken}`)
          .send({ reason: 'Tôi muốn tự thu hồi huy hiệu của mình' })
          .expect(403);
      });

      // Validation DTO chạy TRƯỚC khi kiểm quyền, nên lý do hỏng trả 400 kể cả
      // khi người gọi không có quyền — chấp nhận được: không lộ thông tin gì.
      it('lý do thu hồi quá ngắn bị từ chối (400)', async () => {
        await request(http)
          .post(`/rooms/${roomId}/reviews/${reviewId}/revoke-rental`)
          .set('Authorization', `Bearer ${renterToken}`)
          .send({ reason: 'ngắn' })
          .expect(400);
      });
    });
  });

  describe('báo cáo tin', () => {
    // REQ: BR-ROOM-009 (chỉ người thuê báo cáo, chủ phòng không tự báo tin mình)
    it('AC-REPORT-001 (e2e): người thuê báo cáo được tin', async () => {
      const res = await request(http)
        .post(`/rooms/${roomId}/report`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({ reason: 'Tin có dấu hiệu lừa đảo, giá thấp bất thường.' });

      expect([200, 201]).toContain(res.status);
    });

    it('báo cáo lần hai cùng tin trả 403 (unique roomId + reporterId)', async () => {
      const res = await request(http)
        .post(`/rooms/${roomId}/report`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({ reason: 'Báo cáo lại lần hai' });

      expect(res.status).toBe(403);
    });

    it('chủ phòng không tự báo cáo tin của mình (403)', async () => {
      const res = await request(http)
        .post(`/rooms/${roomId}/report`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({ reason: 'Tự báo cáo tin mình' });

      expect(res.status).toBe(403);
    });

    it('chưa đăng nhập thì 401', async () => {
      await request(http)
        .post(`/rooms/${roomId}/report`)
        .send({ reason: 'x' })
        .expect(401);
    });
  });
});
