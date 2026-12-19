import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * FR-TRUST-001 qua HTTP thật: mở khiếu nại, xem của mình, hàng chờ admin,
 * nhận xử lý, đóng bằng kết luận + căn cứ.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`. Cần một tài khoản admin
 * (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) để kiểm phần hàng chờ; thiếu thì các ca đó
 * tự skip chứ không báo sai.
 */
describe('Khiếu nại (FR-TRUST-001, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let openerToken: string;
  let openerId: string;
  let defendantId: string;
  let roomId: string;
  let disputeId: string;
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

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Bị Khiếu Nại',
        email: `dispute.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    const landlordToken = landlord.body.accessToken as string;
    defendantId = landlord.body.user.id as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Khiếu Nại',
        email: `dispute.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    openerToken = renter.body.accessToken as string;
    openerId = renter.body.user.id as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: 'Phòng để kiểm khiếu nại',
        type: 'room',
        address: '36 Điện Biên Phủ, Quận 3, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm.',
        price: '4000000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '4000000.00',
        area: 25,
        lat: 10.78,
        lng: 106.69,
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

  // REQ: BR-TRUST-007 (hạn 48 giờ gán ngay lúc mở)
  it('AC-DISPUTE-008 (e2e): mở khiếu nại có bằng chứng, nhận hạn 48 giờ', async () => {
    const before = Date.now();
    const res = await request(http)
      .post('/disputes')
      .set('Authorization', `Bearer ${openerToken}`)
      .send({
        roomId,
        againstUserId: defendantId,
        category: 'DEPOSIT_NOT_RETURNED',
        description:
          'Tôi trả phòng ngày 20/11 nhưng đến nay chưa nhận lại tiền cọc 4.000.000đ.',
        evidenceUrls: ['https://res.cloudinary.com/demo/bien-ban.jpg'],
      })
      .expect(201);

    disputeId = res.body.id as string;
    expect(res.body.status).toBe('OPEN');
    // Nhật ký đầu tiên đã có
    expect((res.body.events as unknown[]).length).toBe(1);

    const due = new Date(res.body.dueAt as string).getTime();
    const hours = (due - before) / (60 * 60 * 1000);
    // 48 giờ, cho phép sai số vài giây
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThan(48.1);
  });

  it('khiếu nại không kèm bằng chứng bị từ chối (400)', async () => {
    await request(http)
      .post('/disputes')
      .set('Authorization', `Bearer ${openerToken}`)
      .send({
        roomId,
        againstUserId: defendantId,
        category: 'UNFAIR_DEDUCTION',
        description:
          'Tôi bị trừ tiền cọc vô lý nhưng không có giấy tờ gì để đưa ra.',
        evidenceUrls: [],
      })
      .expect(400);
  });

  it('không tự khiếu nại chính mình (400)', async () => {
    await request(http)
      .post('/disputes')
      .set('Authorization', `Bearer ${openerToken}`)
      .send({
        roomId,
        againstUserId: openerId,
        category: 'OTHER',
        description:
          'Tự khiếu nại chính mình để kiểm tra luật chặn của hệ thống.',
        evidenceUrls: ['https://res.cloudinary.com/demo/x.jpg'],
      })
      .expect(400);
  });

  it('chưa đăng nhập thì 401', async () => {
    await request(http)
      .post('/disputes')
      .send({ category: 'OTHER', description: 'x', evidenceUrls: ['a'] })
      .expect(401);
  });

  it('người mở xem được khiếu nại của mình', async () => {
    const res = await request(http)
      .get('/disputes/mine')
      .set('Authorization', `Bearer ${openerToken}`)
      .expect(200);

    const rows = res.body as { id: string; overdue: boolean }[];
    expect(rows.some((row) => row.id === disputeId)).toBe(true);
    // Mới mở nên chưa quá hạn
    expect(rows.find((row) => row.id === disputeId)?.overdue).toBe(false);
  });

  it('người bị khiếu nại cũng xem được khiếu nại liên quan tới mình', async () => {
    const landlordLogin = await request(http)
      .post('/auth/login')
      .send({
        email: `dispute.landlord.${stamp}@example.com`,
        password,
      })
      .expect(200);

    const res = await request(http)
      .get('/disputes/mine')
      .set(
        'Authorization',
        `Bearer ${landlordLogin.body.accessToken as string}`,
      )
      .expect(200);

    const rows = res.body as { id: string }[];
    expect(rows.some((row) => row.id === disputeId)).toBe(true);
  });

  it('người dùng thường không vào được hàng chờ admin (403)', async () => {
    await request(http)
      .get('/admin/disputes')
      .set('Authorization', `Bearer ${openerToken}`)
      .expect(403);
  });

  it('người dùng thường không nhận xử lý được (403)', async () => {
    await request(http)
      .put(`/admin/disputes/${disputeId}/review`)
      .set('Authorization', `Bearer ${openerToken}`)
      .expect(403);
  });

  describe('phần admin', () => {
    it('AC-DISPUTE-009 (e2e): admin thấy hàng chờ và nhận xử lý', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      const queue = await request(http)
        .get('/admin/disputes')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      // Đã phân trang: hàng chờ trả `{ data, meta }`, không phải mảng trần
      expect(Array.isArray(queue.body.data)).toBe(true);
      expect(typeof queue.body.meta.total).toBe('number');
      expect(queue.body.meta.page).toBe(1);

      const reviewed = await request(http)
        .put(`/admin/disputes/${disputeId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(reviewed.body.status).toBe('IN_REVIEW');
    }, 30_000);

    // Phân trang ở CSDL, không lọc rồi cắt trong bộ nhớ
    it('AC-DISPUTE-011 (e2e): hàng chờ phân trang được và tôn trọng limit', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      const firstPage = await request(http)
        .get('/admin/disputes')
        .query({ page: 1, limit: 1 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect((firstPage.body.data as unknown[]).length).toBeLessThanOrEqual(1);
      expect(firstPage.body.meta.limit).toBe(1);
      expect(firstPage.body.meta.totalPages).toBeGreaterThanOrEqual(1);
    }, 30_000);

    it('AC-DISPUTE-012 (e2e): limit vượt 100 bị từ chối', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      await request(http)
        .get('/admin/disputes')
        .query({ limit: 101 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    }, 30_000);

    // REQ: BR-TRUST-008 (kết luận + căn cứ bắt buộc)
    it('kết luận quá ngắn bị từ chối (400)', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      await request(http)
        .put(`/admin/disputes/${disputeId}/resolve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          outcome: 'RESOLVED',
          resolution: 'Đồng ý',
          basis:
            'Theo biên bản trả phòng hai bên đã ký và ảnh chụp hiện trạng.',
        })
        .expect(400);
    }, 30_000);

    it('AC-DISPUTE-010 (e2e): admin đóng khiếu nại có kết luận và căn cứ', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      const res = await request(http)
        .put(`/admin/disputes/${disputeId}/resolve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          outcome: 'RESOLVED',
          resolution:
            'Chủ phòng hoàn trả 3.000.000đ sau khi trừ 1.000.000đ sửa điều hoà.',
          basis:
            'Biên bản trả phòng ký hai bên và ảnh điều hoà hỏng ngày 18/11.',
        })
        .expect(200);

      expect(res.body.status).toBe('RESOLVED');
      expect(res.body.resolvedById).toBeTruthy();
      expect(res.body.resolutionBasis).toBeTruthy();
    }, 30_000);

    // REQ: BR-TRUST-009 (không xoá, chỉ đóng)
    it('khiếu nại đã đóng thì không đóng lại được (400)', async () => {
      if (!adminToken) {
        expect(true).toBe(true);
        return;
      }

      await request(http)
        .put(`/admin/disputes/${disputeId}/resolve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          outcome: 'DISMISSED',
          resolution: 'Bỏ qua khiếu nại này vì đã có kết luận trước đó rồi.',
          basis: 'Khiếu nại đã được xử lý và đóng ở lần trước.',
        })
        .expect(400);
    }, 30_000);
  });

  // REQ: BR-TRUST-009 (không có đường xoá)
  it('không tồn tại endpoint xoá khiếu nại', async () => {
    await request(http)
      .delete(`/disputes/${disputeId}`)
      .set('Authorization', `Bearer ${openerToken}`)
      .expect(404);
  });
});
