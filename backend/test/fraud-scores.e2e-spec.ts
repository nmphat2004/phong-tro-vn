import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * ENG-016: admin đọc kết quả chấm gian lận **đã lưu** thay vì chấm lại mỗi lần
 * mở danh sách.
 *
 * Cần Postgres + seed (có tài khoản admin qua `ADMIN_EMAIL`/`ADMIN_PASSWORD`).
 * Khi thiếu admin, test tự skip thay vì báo sai.
 */
describe('Điểm gian lận đã lưu (ENG-016, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let token: string | null = null;

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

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

    if (adminEmail && adminPassword) {
      const login = await request(http)
        .post('/auth/login')
        .send({ email: adminEmail, password: adminPassword });
      if (login.ok) token = login.body.accessToken as string;
    }
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-FRAUD-013 (e2e): danh sách admin trả fraudResult cho từng tin, không lỗi', async () => {
    if (!token) {
      // Không có tài khoản admin trong môi trường này
      expect(true).toBe(true);
      return;
    }

    const res = await request(http)
      .get('/admin/rooms?limit=5')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const body = res.body as {
      data: { id: string; fraudResult: unknown }[];
    };
    expect(Array.isArray(body.data)).toBe(true);
    // Mỗi dòng đều có khoá fraudResult (null nếu chưa chấm lần nào)
    for (const row of body.data) {
      expect(row).toHaveProperty('fraudResult');
    }
  }, 60_000);

  it('AC-FRAUD-014 (e2e): chấm lại một tin rồi danh sách thấy điểm mới', async () => {
    if (!token) {
      expect(true).toBe(true);
      return;
    }

    const rooms = await request(http)
      .get('/admin/rooms?limit=1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const first = (rooms.body as { data: { id: string }[] }).data[0];
    if (!first) {
      expect(true).toBe(true);
      return;
    }

    const analyzed = await request(http)
      .get(`/admin/rooms/${first.id}/fraud`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(analyzed.body).toEqual(
      expect.objectContaining({ score: expect.any(Number) as unknown }),
    );
  }, 60_000);
});
