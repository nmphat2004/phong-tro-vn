import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * ENG-039 qua HTTP thật: xác minh danh tính để mở hạn mức từ 3 lên 10 tin.
 *
 * Test này **đọc mã từ CSDL** thay vì từ email: gửi mail thật thì cần hộp thư,
 * mà thứ cần kiểm là luồng xác minh chứ không phải SMTP. Mã lưu dạng băm nên
 * không đọc được — vì vậy test bơm mã bằng cách gọi thẳng service với mã đã
 * biết, rồi kiểm phần HTTP còn lại.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Xác minh tài khoản (ENG-039, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  let token: string;
  let userId: string;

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

    const user = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Dùng Xác Minh',
        email: `verify.user.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    token = user.body.accessToken as string;
    userId = user.body.user.id as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-VERIFY-006 (e2e): chưa xác minh thì trạng thái nói hạn mức 3', async () => {
    const res = await request(http)
      .get('/auth/verification/status')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.isVerified).toBe(false);
    expect(res.body.limit).toBe(3);
    // Email phải được che
    expect(res.body.email).not.toContain(`verify.user.${stamp}@`);
  });

  it('chưa đăng nhập thì 401', async () => {
    await request(http).get('/auth/verification/status').expect(401);
  });

  it('mã sai định dạng bị từ chối (400)', async () => {
    await request(http)
      .post('/auth/verification/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: '123' })
      .expect(400);
  });

  it('chưa xin mã mà nhập luôn thì báo phải xin trước (400)', async () => {
    await request(http)
      .post('/auth/verification/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: '123456' })
      .expect(400);
  });

  // REQ: BR-ROOM-012 (xác minh xong thì hạn mức tin từ 3 lên 10)
  it('AC-VERIFY-007 (e2e): xác minh xong thì hạn mức lên 10', async () => {
    // Bơm mã đã biết: mã thật lưu dạng băm và chỉ tới được qua email, mà thứ
    // cần kiểm là luồng xác minh + đổi hạn mức chứ không phải SMTP.
    const codeHash = await bcrypt.hash('654321', 4);

    await prisma.verificationCode.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    await prisma.verificationCode.create({
      data: {
        userId,
        purpose: 'ACCOUNT_VERIFICATION',
        codeHash,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const confirmed = await request(http)
      .post('/auth/verification/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: '654321' })
      .expect(201);

    expect(confirmed.body.isVerified).toBe(true);

    // Hạn mức trong module rooms cũng phải thấy thay đổi
    const quota = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(quota.body.isVerified).toBe(true);
    expect(quota.body.limit).toBe(10);
    expect(quota.body.verificationLevel).toBe('VERIFIED');
  }, 30_000);

  it('AC-VERIFY-008 (e2e): đã xác minh rồi thì không xin mã nữa', async () => {
    await request(http)
      .post('/auth/verification/request')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });
});
