import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * FR-ROOM-011 / `BR-ROOM-012` qua HTTP thật: hạn mức **cứng** số tin đang hiển
 * thị theo mức xác minh (3 tin chưa xác minh, 10 tin đã xác minh).
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Hạn mức tin theo mức xác minh (FR-ROOM-011, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let token: string;
  const roomIds: string[] = [];

  const stamp = Date.now();
  const password = 'matkhau123';

  /** Dựng dữ liệu tin tối thiểu; mỗi lần gọi tạo một tin mới. */
  function roomPayload(index: number) {
    return {
      title: `Phòng kiểm hạn mức số ${index}`,
      type: 'room',
      address: `${index} Nguyễn Thị Minh Khai, Quận 1, TP.HCM`,
      rule: 'Giữ vệ sinh chung',
      description:
        'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm ổn định.',
      price: '3500000.00',
      electricityCost: '3500.00',
      waterCost: '25000.00',
      waterChargeType: 'PER_M3',
      deposit: '3500000.00',
      area: 20,
      lat: 10.78,
      lng: 106.69,
    };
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

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Hạn Mức',
        email: `quota.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    token = landlord.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: FR-ROOM-011 (GET /rooms/quota trả used/limit/mức xác minh)
  it('AC-ROOM-023 (e2e): chủ mới có hạn mức 3, đang dùng 0', async () => {
    const res = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.limit).toBe(3);
    expect(res.body.used).toBe(0);
    expect(res.body.remaining).toBe(3);
    expect(res.body.verificationLevel).toBe('UNVERIFIED');
  });

  it('chưa đăng nhập thì 401', async () => {
    await request(http).get('/rooms/quota').expect(401);
  });

  // REQ: BR-ROOM-012 (tối đa 3 tin với tài khoản chưa xác minh)
  // Mỗi lần tạo tin còn chạy chấm gian lận nên 3 tin vượt 5 giây mặc định.
  it('AC-ROOM-024 (e2e): đăng đủ 3 tin rồi tin thứ 4 bị chặn 409', async () => {
    for (let index = 1; index <= 3; index += 1) {
      const res = await request(http)
        .post('/rooms')
        .set('Authorization', `Bearer ${token}`)
        .send(roomPayload(index))
        .expect(201);
      roomIds.push(res.body.id as string);
    }

    const quota = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(quota.body.used).toBe(3);
    expect(quota.body.remaining).toBe(0);

    const blocked = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send(roomPayload(4))
      .expect(409);

    // Câu lỗi phải nêu số đang dùng và cách tăng hạn mức
    expect(String(blocked.body.message)).toContain('3/3');
    // `ENG-023`: kênh xác minh thật là EMAIL, không phải số điện thoại
    expect(String(blocked.body.message)).toContain('Xác minh email');
    expect(String(blocked.body.message)).not.toContain('số điện thoại');
  }, 30_000);

  // Tin đã cho thuê KHÔNG chiếm chỗ — chủ lâu năm không bị chặn oan
  it('AC-ROOM-025 (e2e): đánh dấu đã cho thuê thì hạn mức được giải phóng', async () => {
    await request(http)
      .put(`/rooms/${roomIds[0]}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'RENTED' })
      .expect(200);

    const quota = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(quota.body.used).toBe(2);
    expect(quota.body.remaining).toBe(1);

    // Và đăng được tin mới
    const created = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send(roomPayload(5))
      .expect(201);
    roomIds.push(created.body.id as string);
  });

  // Tin đang ẩn cũng không chiếm chỗ
  it('AC-ROOM-026 (e2e): ẩn tin cũng giải phóng hạn mức', async () => {
    const before = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const usedBefore = before.body.used as number;
    expect(usedBefore).toBe(3);

    const activeRoom = roomIds[1];
    await request(http)
      .put(`/rooms/${activeRoom}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'HIDDEN' })
      .expect(200);

    const after = await request(http)
      .get('/rooms/quota')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(after.body.used).toBe(usedBefore - 1);
  });
});
