import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * API-008: giới hạn tần suất. `POST /auth/login` chỉ 10 lần/phút mỗi IP, nên
 * lần thứ 11 phải là `429` thay vì thử mật khẩu vô hạn.
 *
 * Test này gọi thật 11 lần liên tiếp — dùng tài khoản không tồn tại để không
 * ảnh hưởng dữ liệu, và chỉ quan tâm mã trạng thái.
 */
describe('Rate limit đăng nhập (API-008, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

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
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-AUTH-011: gọi login quá 10 lần/phút thì nhận 429', async () => {
    const body = {
      email: `khong-ton-tai.${Date.now()}@example.com`,
      password: 'sai-mat-khau',
    };

    const statuses: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      const res = await request(http).post('/auth/login').send(body);
      statuses.push(res.status);
    }

    const first = statuses.slice(0, 10);
    const rest = statuses.slice(10);

    expect(first.every((code) => code === 401)).toBe(true);
    expect(rest).toContain(429);
  }, 30_000);
});
