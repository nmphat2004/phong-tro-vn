import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * FR-LEASE-003: chủ phòng ghi chỉ số điện theo tháng — kiểm qua HTTP thật.
 *
 * Cần Postgres đang chạy (Supabase hoặc local) và đã `prisma migrate deploy`.
 */
describe('Chỉ số điện nước (FR-LEASE-003, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let token: string;
  let roomId: string;

  const email = `meter.${Date.now()}@example.com`;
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

    const registered = await request(http)
      .post('/auth/register')
      .send({ fullName: 'Chủ Trọ Meter', email, password, role: 'LANDLORD' })
      .expect(201);
    token = registered.body.accessToken as string;

    const created = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Phòng để kiểm chỉ số điện nước',
        type: 'room',
        address: '12 Nguyễn Trãi, Quận 5, TP.HCM',
        rule: 'x',
        description:
          'Phòng sạch sẽ thoáng mát gần chợ và trường học, giờ giấc tự do, an ninh tốt.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 20,
        lat: 10.75,
        lng: 106.68,
      })
      .expect(201);
    roomId = created.body.id as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  it('AC-METER-005 (e2e): ghi chỉ số rồi đọc lại thấy tiêu thụ và thành tiền', async () => {
    await request(http)
      .post(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'ELECTRICITY',
        period: '2026-11',
        previous: '1234.00',
        current: '1289.00',
        unitPrice: '3500.00',
      })
      .expect(201);

    const list = await request(http)
      .get(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const rows = list.body as {
      kind: string;
      consumption: string;
      charge: string;
    }[];
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe('ELECTRICITY');
    expect(rows[0].consumption).toBe('55');
    expect(rows[0].charge).toBe('192500');
  });

  it('AC-METER-006 (e2e): nhập lại cùng tháng thì sửa, không tạo dòng thứ hai', async () => {
    await request(http)
      .post(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'ELECTRICITY',
        period: '2026-11',
        previous: '1234.00',
        current: '1300.00',
        unitPrice: '3500.00',
      })
      .expect(201);

    const list = await request(http)
      .get(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const rows = list.body as { consumption: string; charge: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0].consumption).toBe('66');
    expect(rows[0].charge).toBe('231000');
  });

  // REQ: BR-LEASE-010
  it('AC-METER-007 (e2e): chỉ số mới nhỏ hơn cũ trả 400', async () => {
    await request(http)
      .post(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'WATER',
        period: '2026-11',
        previous: '500.00',
        current: '450.00',
        unitPrice: '25000.00',
      })
      .expect(400);
  });

  it('chưa đăng nhập thì 401', async () => {
    await request(http).get(`/rooms/${roomId}/meter-readings`).expect(401);
  });

  it('người khác không ghi được chỉ số (403)', async () => {
    const other = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Khác',
        email: `other.${Date.now()}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);

    await request(http)
      .post(`/rooms/${roomId}/meter-readings`)
      .set('Authorization', `Bearer ${other.body.accessToken as string}`)
      .send({
        kind: 'WATER',
        period: '2026-11',
        previous: '10.00',
        current: '12.00',
        unitPrice: '25000.00',
      })
      .expect(403);
  });

  // REQ: FR-LEASE-003 đầy đủ (chỉ số gắn hợp đồng → người thuê xem được)
  describe('chỉ số gắn hợp đồng', () => {
    let leaseId: string;
    let renterToken: string;
    let outsiderToken: string;

    beforeAll(async () => {
      const stamp = Date.now();
      const renter = await request(http)
        .post('/auth/register')
        .send({
          fullName: 'Người Thuê Chỉ Số',
          email: `meter.renter.${stamp}@example.com`,
          password,
          role: 'RENTER',
        })
        .expect(201);
      renterToken = renter.body.accessToken as string;

      const outsider = await request(http)
        .post('/auth/register')
        .send({
          fullName: 'Người Ngoài Chỉ Số',
          email: `meter.outsider.${stamp}@example.com`,
          password,
          role: 'RENTER',
        })
        .expect(201);
      outsiderToken = outsider.body.accessToken as string;

      const lease = await request(http)
        .post('/lease')
        .set('Authorization', `Bearer ${token}`)
        .send({
          roomId,
          renterId: renter.body.user.id as string,
          startDate: '2026-12-01',
          months: 12,
        })
        .expect(201);
      leaseId = lease.body.id as string;
    });

    it('AC-METER-009 (e2e): chủ phòng ghi chỉ số gắn vào hợp đồng', async () => {
      const res = await request(http)
        .post(`/rooms/${roomId}/meter-readings`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          kind: 'WATER',
          period: '2026-12',
          previous: '100.00',
          current: '112.00',
          unitPrice: '25000.00',
          leaseId,
        })
        .expect(201);

      expect(res.body.leaseId).toBe(leaseId);
    });

    it('AC-METER-010 (e2e): người thuê xem được chỉ số của hợp đồng mình', async () => {
      const res = await request(http)
        .get(`/rooms/${roomId}/meter-readings`)
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      const rows = res.body as { leaseId: string | null; charge: string }[];
      expect(rows.length).toBeGreaterThanOrEqual(1);
      expect(rows.every((row) => row.leaseId === leaseId)).toBe(true);
      expect(rows[0].charge).toBe('300000');
    });

    it('người ngoài không có hợp đồng thì 403', async () => {
      await request(http)
        .get(`/rooms/${roomId}/meter-readings`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);
    });

    it('không gắn được chỉ số vào hợp đồng của phòng khác', async () => {
      const otherRoom = await request(http)
        .post('/rooms')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Phòng khác để kiểm gắn nhầm hợp đồng',
          type: 'room',
          address: '99 Lý Tự Trọng, Quận 1, TP.HCM',
          rule: 'x',
          description:
            'Phòng khác dùng để kiểm việc gắn chỉ số nhầm sang hợp đồng phòng này.',
          price: '3000000.00',
          electricityCost: '3500.00',
          waterCost: '25000.00',
          waterChargeType: 'PER_M3',
          deposit: '3000000.00',
          area: 20,
          lat: 10.77,
          lng: 106.7,
        })
        .expect(201);

      await request(http)
        .post(`/rooms/${otherRoom.body.id as string}/meter-readings`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          kind: 'WATER',
          period: '2026-12',
          previous: '1.00',
          current: '2.00',
          unitPrice: '25000.00',
          leaseId,
        })
        .expect(400);
    });
  });
});
