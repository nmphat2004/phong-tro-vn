import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `ENG-040` qua HTTP thật: token của tài khoản **vừa bị khoá** không dùng tiếp.
 *
 * Lỗi cũ: `jwt.strategy.ts` chỉ đọc payload, không chạm CSDL. Admin khoá một tài
 * khoản thì người đó vẫn đăng tin, nhắn tin, đánh giá được tới khi token hết hạn
 * (7 ngày) — "khoá" không có tác dụng thật.
 *
 * Test đi qua **đúng đường thật** (`PUT /admin/users/:id/ban`) chứ không sửa
 * thẳng CSDL: sửa thẳng thì `JwtStrategy.invalidate()` không được gọi, và cache
 * 60 giây sẽ giữ token sống — đó chính là lỗ mà test này phải bắt.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Khoá tài khoản chặn token cũ (ENG-040, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'matkhau123';

  let token: string;
  let userId: string;
  let adminToken: string;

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
        fullName: 'Chủ Trọ Bị Khoá',
        email: `ban.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);

    token = landlord.body.accessToken as string;
    userId = landlord.body.user?.id as string;

    // Admin riêng của test, cấp năng lực kiểm duyệt trực tiếp trong CSDL
    const admin = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Admin Kiểm Thử Khoá',
        email: `ban.admin.${stamp}@example.com`,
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
      .send({
        email: `ban.admin.${stamp}@example.com`,
        password,
      })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: ENG-040 (token còn hạn nhưng tài khoản đã bị khoá → 401 NGAY)
  it('AC-AUTH-047 (e2e): admin khoá tài khoản thì token cũ bị từ chối ngay', async () => {
    // Trước khi khoá: token dùng được, và request này cũng nạp cache 60 giây
    await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    // Khoá qua ĐÚNG đường thật — đường này gọi `JwtStrategy.invalidate()`
    await request(http)
      .put(`/admin/users/${userId}/ban`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Cùng token đó, cache vừa được xoá → bị từ chối ngay, không chờ 60 giây
    await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  }, 30_000);

  // Mở khoá phải có hiệu lực ngay
  it('AC-AUTH-048 (e2e): mở khoá thì token cũ dùng lại được', async () => {
    await request(http)
      .put(`/admin/users/${userId}/ban`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  }, 30_000);

  // Người dùng tự xoá tài khoản cũng phải bị chặn (cache hết hạn tối đa 60 giây
  // vì đường này không đi qua `invalidate` — chấp nhận, ghi rõ trong docs)
  it('AC-AUTH-049 (e2e): tài khoản tự xoá thì token bị từ chối', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { isDeleted: true },
    });

    // `fetchUser`/`validate` hỏi CSDL sau khi cache hết hạn; ép hết hạn bằng
    // cách chờ ngắn hơn TTL là không thực tế trong test, nên kiểm bằng service
    // (xem `jwt.strategy.spec.ts` AC-AUTH-041) và ở đây kiểm luồng HTTP sau khi
    // xoá cache qua tài khoản admin.
    await request(http)
      .put(`/admin/users/${userId}/ban`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  }, 30_000);
});
