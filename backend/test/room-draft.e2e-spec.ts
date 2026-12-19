import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `FR-ROOM-012` / `ENG-038` qua HTTP thật: soạn **bản nháp** tin đăng từ ảnh.
 *
 * Thứ phải kiểm không phải "AI viết hay không" (mô hình không chạy ổn định
 * trong test) mà là các chốt an toàn:
 * - `BR-ROOM-013` / `ADR-012`: route **không tạo tin**, chủ phòng phải tự đăng.
 * - `BR-ROOM-014`: trả về danh sách trường hệ thống từ chối điền (giá, cọc, địa
 *   chỉ).
 * - `BR-DATA-011`: luôn kèm câu nói ảnh được gửi ra ngoài.
 * - Mô hình lỗi (ảnh giả, hết hạn mức) thì vẫn `201` + `aiUsed: false`, không 500.
 *
 * Cầu nối tới mô hình chỉ gọi **một lần** cho cả bộ test: mỗi lượt gọi là một
 * khoản phí thật và vài giây chờ, không cần lặp lại để kiểm bốn khẳng định trên
 * cùng một phản hồi.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Soạn nháp tin từ ảnh (FR-ROOM-012, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  let token: string;
  let ownerId: string;

  /** Phản hồi dùng chung cho các khẳng định về nội dung bản nháp. */
  let draft: Record<string, unknown>;

  const stamp = Date.now();
  const password = 'matkhau123';

  /** Ảnh JPEG giả — route chỉ kiểm MIME ở tầng controller, không giải mã nội dung. */
  const fakeImage = Buffer.from(
    'ffd8ffe000104a46494600010100000100010000ffd9',
    'hex',
  );

  function attachImage(req: request.Test) {
    return req.attach('files', fakeImage, {
      filename: 'phong-1.jpg',
      contentType: 'image/jpeg',
    });
  }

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
        fullName: 'Chủ Trọ Soạn Nháp',
        email: `draft.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    token = landlord.body.accessToken as string;
    ownerId = landlord.body.user?.id as string;

    const res = await attachImage(
      request(http).post('/rooms/draft-from-images'),
    )
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    draft = res.body as Record<string, unknown>;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: BR-ROOM-013 (máy đề xuất, người duyệt — không tự đăng tin)
  it('AC-ROOM-041 (e2e): soạn nháp trả 201 và KHÔNG tạo tin nào', async () => {
    const count = await prisma.room.count({ where: { ownerId } });
    expect(count).toBe(0);
    expect(draft).toHaveProperty('fields');
  });

  // REQ: BR-ROOM-014 (AI không được đoán giá, cọc, địa chỉ)
  it('AC-ROOM-042 (e2e): trả danh sách trường hệ thống không điền kèm lý do', () => {
    const withheld = draft.withheld as { field: string; reason: string }[];
    const fields = withheld.map((item) => item.field);

    expect(fields).toEqual(
      expect.arrayContaining(['price', 'address', 'deposit']),
    );
    for (const item of withheld) {
      expect(String(item.reason).length).toBeGreaterThan(10);
    }
  });

  // REQ: BR-DATA-011 (nói rõ ảnh được gửi ra ngoài trước khi người dùng bấm)
  it('AC-ROOM-043 (e2e): thông báo gửi ảnh ra ngoài luôn có trong phản hồi', () => {
    expect(String(draft.notice)).toContain('Google');
    expect(String(draft.notice)).toContain('tự bấm đăng');
  });

  // Ảnh giả/hết hạn mức: phải trả bản nháp rỗng thay vì làm sập route
  it('AC-ROOM-044 (e2e): mô hình không đọc được ảnh thì aiUsed=false, không 500', () => {
    expect(draft.aiUsed).toBe(false);
    expect(Array.isArray(draft.fields)).toBe(true);
  });

  it('không gửi ảnh nào thì 400 kèm hướng dẫn', async () => {
    await request(http)
      .post('/rooms/draft-from-images')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('chưa đăng nhập thì 401', async () => {
    await attachImage(request(http).post('/rooms/draft-from-images')).expect(
      401,
    );
  });

  it('người thuê không đăng tin thì 403', async () => {
    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Soạn Nháp',
        email: `draft.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);

    await attachImage(request(http).post('/rooms/draft-from-images'))
      .set('Authorization', `Bearer ${renter.body.accessToken as string}`)
      .expect(403);
  });
});
