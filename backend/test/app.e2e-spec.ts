import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

/**
 * E2E API — luồng chính (ENG-003, ADR-016).
 *
 * Cần **Postgres thật** đang chạy và đã `prisma migrate deploy` + seed. Biến
 * `DATABASE_URL` phải trỏ vào CSDL test; mỗi test dùng email ngẫu nhiên nên
 * chạy lại nhiều lần không đụng dữ liệu cũ.
 *
 * Luồng phủ: đăng ký → đăng nhập → xem danh sách/tiện nghi → đăng tin (chủ
 * phòng) → xem chi tiết tin vừa đăng → kiểm quyền (người thuê không đăng được
 * tin) → đổi trạng thái tin của mình.
 */
describe('API luồng chính (e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  const uniqueEmail = (prefix: string) =>
    `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;

  const password = 'matkhau123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Cùng cấu hình với `src/main.ts` (không `enableImplicitConversion`)
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
    http = app.getHttpServer();
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('GET /rooms trả danh sách có phân trang', async () => {
    const res = await request(http).get('/rooms').expect(200);

    expect(res.body).toEqual({
      data: expect.any(Array),
      meta: expect.objectContaining({
        page: 1,
        limit: 10,
        total: expect.any(Number),
        totalPages: expect.any(Number),
      }),
    });
  });

  it('GET /rooms/amenities trả danh mục tiện nghi đã seed', async () => {
    const res = await request(http).get('/rooms/amenities').expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect((res.body as unknown[]).length).toBeGreaterThan(0);
  });

  // REQ: BR-AUTH-001 (đăng ký tạo tài khoản và trả token)
  it('AC-AUTH-001 (e2e): đăng ký rồi đăng nhập được', async () => {
    const email = uniqueEmail('renter');

    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Người Thuê Test', email, password })
      .expect(201);

    expect(registered.body).toEqual(
      expect.objectContaining({
        accessToken: expect.any(String) as unknown,
        refreshToken: expect.any(String) as unknown,
        user: expect.objectContaining({ email }) as unknown,
      }),
    );
    expect(JSON.stringify(registered.body)).not.toContain('passwordHash');

    const loggedIn = await request(http)
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    expect(loggedIn.body.accessToken).toEqual(expect.any(String));
  });

  it('đăng ký trùng email trả 409', async () => {
    const email = uniqueEmail('trung');
    const body = { fullName: 'Trùng Email', email, password };

    await request(http).post('/auth/register').send(body).expect(201);
    await request(http).post('/auth/register').send(body).expect(409);
  });

  it('đăng nhập sai mật khẩu trả 401', async () => {
    const email = uniqueEmail('saimk');
    await request(http)
      .post('/auth/register')
      .send({ fullName: 'Sai MK', email, password })
      .expect(201);

    await request(http)
      .post('/auth/login')
      .send({ email, password: 'sai-hoan-toan' })
      .expect(401);
  });

  it('GET /rooms/my-rooms không có token trả 401', async () => {
    await request(http).get('/rooms/my-rooms').expect(401);
  });

  // REQ: BR-ROOM-010 (chủ phòng đăng tin, máy chấm gian lận chạy sau khi ghi)
  it('AC-ROOM-001 (e2e): chủ phòng đăng tin rồi xem lại được chi tiết', async () => {
    const email = uniqueEmail('landlord');
    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Chủ Trọ Test', email, password, role: 'LANDLORD' })
      .expect(201);
    const token = registered.body.accessToken as string;

    const created = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Phòng trọ e2e thoáng mát gần trung tâm',
        type: 'room',
        address: '123 Nguyễn Huệ, Quận 1, TP.HCM',
        rule: 'Không nuôi thú cưng',
        description:
          'Phòng rộng rãi có cửa sổ, gần chợ và trường học, giờ giấc tự do, an ninh tốt.',
        price: '3500000.00',
        electricityCost: '4000.00',
        waterCost: '100000.00',
        deposit: '3500000.00',
        area: 25,
        floor: 2,
        lat: 10.7769,
        lng: 106.7009,
      })
      .expect(201);

    const roomId = created.body.id as string;
    expect(roomId).toEqual(expect.any(String));

    const detail = await request(http).get(`/rooms/${roomId}`).expect(200);
    expect(detail.body).toEqual(
      expect.objectContaining({
        id: roomId,
        title: 'Phòng trọ e2e thoáng mát gần trung tâm',
      }),
    );

    // BR-MONEY-002: tiền trả ra là chuỗi thập phân, không phải số
    expect(typeof detail.body.price).toBe('string');
    expect(detail.body.price).toBe('3500000');
  });

  it('người thuê không đăng được tin (403)', async () => {
    const email = uniqueEmail('renter2');
    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Người Thuê 2', email, password })
      .expect(201);

    await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${registered.body.accessToken as string}`)
      .send({
        title: 'Tin của người thuê',
        type: 'room',
        address: '1 Lê Lợi, Quận 1',
        rule: 'x',
        price: '3000000.00',
        electricityCost: '0.00',
        waterCost: '0.00',
        deposit: '0.00',
      })
      .expect(403);
  });

  // REQ: BR-ROOM-003 (chủ chỉ sửa/xoá tin của mình)
  it('chủ phòng đổi trạng thái tin của mình, RENTED không tự về AVAILABLE', async () => {
    const email = uniqueEmail('landlord2');
    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Chủ Trọ 2', email, password, role: 'LANDLORD' })
      .expect(201);
    const token = registered.body.accessToken as string;

    const created = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Phòng để kiểm trạng thái',
        type: 'room',
        address: '45 Hai Bà Trưng, Quận 1',
        rule: 'x',
        description:
          'Phòng sạch sẽ, thoáng mát, gần trung tâm, phù hợp sinh viên và người đi làm.',
        price: '4000000.00',
        electricityCost: '0.00',
        waterCost: '0.00',
        deposit: '0.00',
        area: 20,
        lat: 10.78,
        lng: 106.7,
      })
      .expect(201);
    const roomId = created.body.id as string;

    await request(http)
      .put(`/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'HIDDEN' })
      .expect(200);

    await request(http)
      .put(`/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'AVAILABLE' })
      .expect(200);

    await request(http)
      .put(`/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'RENTED' })
      .expect(200);

    // BR-ROOM-005: RENTED → AVAILABLE cần admin, chủ bị từ chối 400
    await request(http)
      .put(`/rooms/${roomId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'AVAILABLE' })
      .expect(400);
  });

  // REQ: BR-MONEY-002 (tiền nhận vào là chuỗi thập phân)
  it('đăng tin với giá dạng số thực bị từ chối 400', async () => {
    const email = uniqueEmail('landlord3');
    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Chủ Trọ 3', email, password, role: 'LANDLORD' })
      .expect(201);

    await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${registered.body.accessToken as string}`)
      .send({
        title: 'Tin giá số thực',
        type: 'room',
        address: '1 Lê Lợi, Quận 1',
        rule: 'x',
        price: 3500000,
        electricityCost: '0.00',
        waterCost: '0.00',
        deposit: '0.00',
      })
      .expect(400);
  });
});
