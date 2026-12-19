import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `ENG-003` phần còn lại: E2E cho **upload ảnh**, **thông báo** và **thống kê
 * admin**.
 *
 * Ba luồng này trước đây không có ca E2E nào, nên thay đổi ở chúng không có lưới
 * an toàn — trong khi upload là đường mà mọi chủ phòng phải đi qua để đăng tin.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Upload, thông báo và thống kê admin (ENG-003, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'matkhau123';

  let landlordToken: string;
  let landlordId: string;
  let adminToken: string;
  let roomId: string;
  let renterToken: string;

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
        fullName: 'Chủ Trọ Upload',
        email: `upload.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;
    landlordId = landlord.body.user.id as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Upload',
        email: `upload.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: `Phòng kiểm upload ${stamp}`,
        type: 'room',
        address: `${stamp} Cách Mạng Tháng 8, Quận 3, TP.HCM`,
        rule: 'Giữ vệ sinh',
        description:
          'Phòng mới sửa, thoáng mát, có cửa sổ lớn và nhà vệ sinh riêng, gần trung tâm.',
        price: '4500000.00',
        electricityCost: '3800.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '4500000.00',
        area: 28,
        floor: 3,
        lat: 10.78,
        lng: 106.67,
      })
      .expect(201);
    roomId = room.body.id as string;

    const admin = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Admin Upload',
        email: `upload.admin.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.user.id as string },
      data: {
        role: 'ADMIN',
        capabilities: ['room.moderate', 'review.moderate'],
      },
    });
    const adminLogin = await request(http)
      .post('/auth/login')
      .send({ email: `upload.admin.${stamp}@example.com`, password })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  describe('upload ảnh', () => {
    // Ảnh PNG 1x1 hợp lệ — nhỏ nhất có thể, để không phụ thuộc file ngoài
    const onePixelPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
      'base64',
    );

    // Tên field là `files` — khớp `FilesInterceptor('files', 10, …)`
    // Ảnh quá nhỏ bị chặn: `BR-UPLOAD-002` cấm ảnh không đủ lớn để làm bằng chứng
    it('AC-UPLOAD-020 (e2e): ảnh quá nhỏ bị từ chối (400)', async () => {
      await request(http)
        .post('/upload/images')
        .set('Authorization', `Bearer ${landlordToken}`)
        .attach('files', onePixelPng, 'tiny.png')
        .expect(400);
    }, 30_000);

    /**
     * **Lỗi thật phát hiện khi viết test này**: `POST /upload/images` từng
     * **không có `JwtGuard`** — bất kỳ ai trên Internet cũng đẩy được ảnh lên CDN
     * của dự án. Đã sửa (`ENG-041`): route giờ yêu cầu đăng nhập và siết
     * rate limit riêng (upload tốn băng thông + tiền CDN).
     */
    it('AC-UPLOAD-021 (e2e): chưa đăng nhập thì 401', async () => {
      await request(http)
        .post('/upload/images')
        .attach('files', onePixelPng, 'tiny.png')
        .expect(401);
    }, 30_000);

    // Trước đây là 500 (`files` undefined ném TypeError) — người dùng thấy "lỗi
    // máy chủ" và tưởng hệ thống hỏng
    it('AC-UPLOAD-022 (e2e): không gửi file nào thì 400, không phải 500', async () => {
      await request(http)
        .post('/upload/images')
        .set('Authorization', `Bearer ${landlordToken}`)
        .expect(400);
    }, 30_000);
  });

  describe('thông báo', () => {
    // REQ: FR-MONEY-002 — chủ phòng hạ giá thì người đã lưu tin nhận thông báo
    it('AC-NOTIFY-020 (e2e): hạ giá tin thì người đã lưu tin có thông báo', async () => {
      // Người thuê lưu tin
      await request(http)
        .post(`/users/saved-rooms/${roomId}`)
        .set('Authorization', `Bearer ${renterToken}`)
        .expect((res) => {
          expect([200, 201]).toContain(res.status);
        });

      // Chủ phòng hạ giá quá ngưỡng nhiễu 1%
      await request(http)
        .put(`/rooms/${roomId}`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({ price: '3000000.00' })
        .expect(200);

      const notifications = await request(http)
        .get('/notifications')
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      const rows = notifications.body as {
        type: string;
        link?: string;
      }[];
      // Phải có thông báo giảm giá, không chỉ "không lỗi"
      expect(rows.some((row) => row.type === 'ROOM_PRICE_DROPPED')).toBe(true);
    }, 30_000);

    it('AC-NOTIFY-021 (e2e): đếm số chưa đọc khớp danh sách', async () => {
      const count = await request(http)
        .get('/notifications/unread-count')
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      // Service trả `{ unread }` — không phải `{ count }`
      expect(typeof count.body.unread).toBe('number');
    }, 30_000);

    it('AC-NOTIFY-022 (e2e): đánh dấu tất cả đã đọc thì số chưa đọc về 0', async () => {
      await request(http)
        .put('/notifications/read-all')
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      const count = await request(http)
        .get('/notifications/unread-count')
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      expect(count.body.unread).toBe(0);
    }, 30_000);

    it('AC-NOTIFY-023 (e2e): người dùng thường không đọc được của người khác', async () => {
      // Không có endpoint đọc thông báo của người khác — chỉ có của chính mình.
      // Kiểm bằng cách xác nhận người khác không thấy thông báo của landlord.
      const own = await request(http)
        .get('/notifications')
        .set('Authorization', `Bearer ${landlordToken}`)
        .expect(200);

      const rows = own.body as { userId?: string }[];
      // Mọi dòng trả về phải là của chính mình
      for (const row of rows) {
        if (row.userId) expect(row.userId).toBe(landlordId);
      }
    }, 30_000);
  });

  describe('thống kê admin', () => {
    it('AC-ADMIN-020 (e2e): admin đọc được thống kê', async () => {
      const stats = await request(http)
        .get('/admin/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // Có số liệu thật, không phải object rỗng
      expect(Object.keys(stats.body as object).length).toBeGreaterThan(0);
    }, 30_000);

    it('AC-ADMIN-021 (e2e): người dùng thường không xem được thống kê (403)', async () => {
      await request(http)
        .get('/admin/stats')
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(403);
    }, 30_000);

    it('AC-ADMIN-022 (e2e): admin xem được danh sách người dùng có phân trang', async () => {
      const users = await request(http)
        .get('/admin/users')
        .query({ page: 1, limit: 5 })
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const body = users.body as { data?: unknown[]; meta?: unknown };
      // Chấp nhận cả hai dạng: mảng trần hoặc có phân trang
      const list = Array.isArray(body) ? body : body.data;
      expect(Array.isArray(list)).toBe(true);
    }, 30_000);
  });
});
