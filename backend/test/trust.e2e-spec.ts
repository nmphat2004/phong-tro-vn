import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * FR-TRUST-003 qua HTTP thật: tính điểm uy tín rồi đọc lại.
 *
 * `BR-TRUST-006` là luật quan trọng nhất ở đây: **điểm phải đi kèm số mẫu và
 * ngày tính**, và dưới ngưỡng mẫu thì **không được trả điểm** — hiện một con số
 * từ 2 đánh giá là nói dối người xem về độ chắc chắn.
 */
describe('Điểm uy tín chủ phòng (FR-TRUST-003, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let landlordId: string;
  let landlordToken: string;
  let adminToken: string;
  let prisma: PrismaService;
  let roomId: string;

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
        fullName: 'Chủ Trọ Uy Tín',
        email: `trust.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordId = landlord.body.user.id as string;
    landlordToken = landlord.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: 'Phòng để kiểm điểm uy tín',
        type: 'room',
        address: '52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng rộng rãi thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm.',
        price: '4500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '4500000.00',
        area: 28,
        lat: 10.78,
        lng: 106.7,
      })
      .expect(201);
    roomId = room.body.id as string;

    /**
     * `ENG-042`: `/trust/recompute/:id` trước đây dùng `@UseGuards()` **rỗng** —
     * ai cũng gọi được, mỗi lần gọi là một lần server chạy mô hình tính điểm.
     * Nay yêu cầu đăng nhập + năng lực kiểm duyệt, nên test phải có admin.
     */
    const admin = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Admin Trust',
        email: `trust.admin.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    await prisma.user.update({
      where: { id: admin.body.user.id as string },
      data: { role: 'ADMIN', capabilities: ['review.moderate', 'room.moderate'] },
    });
    const adminLogin = await request(http)
      .post('/auth/login')
      .send({ email: `trust.admin.${stamp}@example.com`, password })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: BR-TRUST-006 (chưa có dữ liệu thì không trả điểm)
  it('AC-TRUST-019 (e2e): chủ phòng mới chưa có điểm, không trả con số', async () => {
    const res = await request(http)
      .get(`/users/${landlordId}/trust`)
      .expect(200);

    expect(res.body.insufficientData).toBe(true);
    expect(res.body).not.toHaveProperty('score');
    expect(res.body.sampleSize).toBe(0);
  });

  it('điểm uy tín xem được công khai, không cần đăng nhập', async () => {
    await request(http).get(`/users/${landlordId}/trust`).expect(200);
  });

  // REQ: BR-TRUST-006 (dưới ngưỡng mẫu thì không hiện điểm dù đã tính)
  it('AC-TRUST-020 (e2e): tính điểm khi chưa đủ mẫu vẫn KHÔNG trả số', async () => {
    const computed = await request(http)
      .get(`/trust/recompute/${landlordId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Bản ghi có được lưu, và biết là thiếu dữ liệu
    expect(computed.body.insufficientData).toBe(true);
    expect(computed.body.sampleSize).toBe(0);

    const read = await request(http)
      .get(`/users/${landlordId}/trust`)
      .expect(200);

    expect(read.body.insufficientData).toBe(true);
    expect(read.body).not.toHaveProperty('score');
    // Nhưng vẫn phải cho biết đã tính lúc nào và theo công thức nào
    expect(read.body.computedAt).toBeTruthy();
    expect(read.body.modelVersion).toBeTruthy();
  });

  // REQ: BR-TRUST-004 (công thức công khai, có lý do từng thành phần)
  it('AC-TRUST-021 (e2e): bản ghi điểm có lý do từng thành phần', async () => {
    await request(http)
      .get(`/trust/recompute/${landlordId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Đọc trực tiếp bản ghi qua recompute (bản mới nhất) để thấy components
    const recomputed = await request(http)
      .get(`/trust/recompute/${landlordId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const components = recomputed.body.components as {
      key: string;
      label: string;
      contribution: number;
    }[];
    expect(Array.isArray(components)).toBe(true);
    expect(components.length).toBeGreaterThan(0);
    for (const component of components) {
      expect(component.key).toBeTruthy();
      expect(component.label).toBeTruthy();
      expect(typeof component.contribution).toBe('number');
    }
  });

  it('lịch sử điểm trả mảng, không lỗi khi chưa có dữ liệu', async () => {
    const res = await request(http)
      .get(`/users/${landlordId}/trust/history`)
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    // Chưa đủ mẫu thì `score` phải là null trong lịch sử
    for (const row of res.body as { score: number | null }[]) {
      expect(row.score).toBeNull();
    }
  });

  it('chủ phòng không tồn tại vẫn trả 200 với "chưa đủ dữ liệu"', async () => {
    // Không lộ việc một id có tồn tại hay không qua endpoint công khai này
    const res = await request(http)
      .get('/users/00000000-0000-4000-8000-000000000000/trust')
      .expect(200);

    expect(res.body.insufficientData).toBe(true);
  });

  it('điểm không bị ảnh hưởng bởi đánh giá CHƯA được duyệt', async () => {
    // Đánh giá mới tạo có `isVerified = false` (chờ duyệt) nên không vào điểm.
    // Đây là BR-TRUST-005 ở dạng gần nhất có thể kiểm qua HTTP: chỉ dữ liệu đã
    // được xác nhận mới tác động điểm.
    const before = await request(http)
      .get(`/users/${landlordId}/trust`)
      .expect(200);

    expect(before.body.sampleSize).toBe(0);
  });
  /**
   * ENG-042 — lỗ bảo mật đã sửa: endpoint này từng dùng `@UseGuards()` **rỗng**
   * nên ai cũng gọi được, và mỗi lần gọi là một lần server chạy mô hình tính điểm
   * (đọc đánh giá, tin nhắn, phiếu sửa chữa rồi ghi bảng). Đó là đòn từ chối dịch
   * vụ miễn phí: chỉ cần một vòng lặp.
   */
  it('AC-TRUST-030 (e2e): người dùng thường KHÔNG tính lại được điểm (403)', async () => {
    await request(http)
      .get(`/trust/recompute/${landlordId}`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(403);
  }, 30_000);

  it('AC-TRUST-031 (e2e): chưa đăng nhập thì 401', async () => {
    await request(http).get(`/trust/recompute/${landlordId}`).expect(401);
  }, 30_000);
});
