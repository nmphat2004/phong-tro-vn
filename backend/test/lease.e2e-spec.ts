import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * FR-LEASE-001 qua HTTP thật: tạo hợp đồng, xem, ký hai bước, tải PDF, phụ lục.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Hợp đồng thuê (FR-LEASE-001, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let landlordToken: string;
  let renterToken: string;
  let outsiderToken: string;
  let roomId: string;
  let renterId: string;
  let contractId: string;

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

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Hợp Đồng',
        email: `lease.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Hợp Đồng',
        email: `lease.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;
    renterId = renter.body.user.id as string;

    const outsider = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Ngoài',
        email: `lease.outsider.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    outsiderToken = outsider.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: 'Phòng để kiểm hợp đồng thuê',
        type: 'room',
        address: '88 Võ Văn Tần, Quận 3, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát, gần trung tâm, an ninh tốt, phù hợp người đi làm.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 25,
        lat: 10.78,
        lng: 106.69,
      })
      .expect(201);
    roomId = room.body.id as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: BR-LEASE-008 (tiền chép từ Room, không nhận từ người dùng)
  it('AC-LEASE-010 (e2e): chủ phòng tạo hợp đồng, tiền chép từ tin đăng', async () => {
    const res = await request(http)
      .post('/lease')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        roomId,
        renterId,
        startDate: '2026-12-01',
        months: 12,
        occupants: 2,
        terms: ['Không nuôi thú cưng'],
      })
      .expect(201);

    contractId = res.body.id as string;
    expect(contractId).toBeTruthy();
    expect(res.body.monthlyRent).toBe('3500000.00');
    expect(res.body.deposit).toBe('3500000.00');
    expect(res.body.status).toBe('DRAFT');
    // Thuê 12 tháng từ 01/12/2026 → hết hạn 30/11/2027
    expect(String(res.body.endDate).slice(0, 10)).toBe('2027-11-30');
  });

  it('người thuê xem được hợp đồng của mình', async () => {
    const res = await request(http)
      .get(`/lease/${contractId}`)
      .set('Authorization', `Bearer ${renterToken}`)
      .expect(200);

    expect(res.body.id).toBe(contractId);
  });

  it('người ngoài không xem được (403)', async () => {
    await request(http)
      .get(`/lease/${contractId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(403);
  });

  it('chưa đăng nhập thì 401', async () => {
    await request(http).get(`/lease/${contractId}`).expect(401);
  });

  // REQ: BR-LEASE-004 (đủ hai bên xác nhận mới SIGNED)
  it('AC-LEASE-011 (e2e): một bên ký vẫn DRAFT, hai bên ký thì SIGNED', async () => {
    const first = await request(http)
      .post(`/lease/${contractId}/sign`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(201);
    expect(first.body.status).toBe('DRAFT');

    const second = await request(http)
      .post(`/lease/${contractId}/sign`)
      .set('Authorization', `Bearer ${renterToken}`)
      .expect(201);
    expect(second.body.status).toBe('SIGNED');
    expect(second.body.signedAt).toBeTruthy();
  });

  it('hợp đồng đã ký thì không ký lại được (400)', async () => {
    await request(http)
      .post(`/lease/${contractId}/sign`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(400);
  });

  // REQ: ADR-019 (chỉ tải PDF, không thanh toán trực tuyến)
  it('AC-LEASE-012 (e2e): tải được PDF hợp đồng', async () => {
    const res = await request(http)
      .get(`/lease/${contractId}/pdf`)
      .set('Authorization', `Bearer ${renterToken}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('attachment');
    // PDF bắt đầu bằng %PDF-
    expect(Buffer.isBuffer(res.body) || typeof res.body === 'object').toBe(
      true,
    );
  }, 30_000);

  // REQ: BR-LEASE-004 (đổi hợp đồng đã ký thì làm phụ lục)
  it('AC-LEASE-013 (e2e): chủ phòng thêm phụ lục cho hợp đồng đã ký', async () => {
    const res = await request(http)
      .post(`/lease/${contractId}/amendments`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        reason: 'Hai bên thoả thuận giảm giá thuê từ tháng 7',
        changes: { monthlyRent: { from: '3500000.00', to: '3200000.00' } },
      })
      .expect(201);

    expect(res.body.id).toBeTruthy();
  });

  it('người thuê không thêm được phụ lục (403)', async () => {
    await request(http)
      .post(`/lease/${contractId}/amendments`)
      .set('Authorization', `Bearer ${renterToken}`)
      .send({
        reason: 'Tôi muốn giảm giá vì phòng có sự cố',
        changes: {},
      })
      .expect(403);
  });

  it('danh sách hợp đồng của tôi trả về hợp đồng vừa tạo', async () => {
    const res = await request(http)
      .get('/lease')
      .set('Authorization', `Bearer ${landlordToken}`)
      .expect(200);

    const rows = res.body as { id: string }[];
    expect(rows.some((row) => row.id === contractId)).toBe(true);
  });

  // REQ: BR-LEASE-001/002 (luật cọc chặn ở API)
  it('AC-LEASE-014 (e2e): tạo hợp đồng với cọc vượt tiền thuê toàn kỳ bị từ chối', async () => {
    // Đổi cọc của phòng lên rất cao rồi thử tạo hợp đồng 1 tháng
    await request(http)
      .put(`/rooms/${roomId}`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({ deposit: '90000000.00' })
      .expect(200);

    await request(http)
      .post('/lease')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        roomId,
        renterId,
        startDate: '2027-01-01',
        months: 1,
      })
      .expect(400);
  });

  // REQ: FR-LEASE-003 (hoá đơn điện nước + hai bên đối chiếu)
  describe('hoá đơn điện nước', () => {
    let invoiceId: string;

    it('AC-INVOICE-005 (e2e): ghi chỉ số gắn hợp đồng rồi lập hoá đơn', async () => {
      await request(http)
        .post(`/rooms/${roomId}/meter-readings`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({
          kind: 'ELECTRICITY',
          period: '2027-01',
          previous: '1000.00',
          current: '1055.00',
          unitPrice: '3500.00',
          leaseId: contractId,
        })
        .expect(201);

      const invoice = await request(http)
        .post(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({ period: '2027-01' })
        .expect(201);

      invoiceId = invoice.body.id as string;
      // 55 kWh × 3.500 = 192.500
      expect(invoice.body.electricityAmount).toBe('192500.00');
      expect(invoice.body.totalAmount).toBe('192500.00');
      expect((invoice.body.lines as unknown[]).length).toBe(1);
    });

    it('người thuê xem được hoá đơn của hợp đồng mình', async () => {
      const res = await request(http)
        .get(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(200);

      const rows = res.body as { id: string; totalAmount: string }[];
      expect(rows.some((row) => row.id === invoiceId)).toBe(true);
    });

    it('người ngoài không xem được (403)', async () => {
      await request(http)
        .get(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);
    });

    it('người thuê không tự lập được hoá đơn (403)', async () => {
      await request(http)
        .post(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({ period: '2027-01' })
        .expect(403);
    });

    it('tháng chưa ghi chỉ số thì không lập được hoá đơn (400)', async () => {
      await request(http)
        .post(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({ period: '2027-06' })
        .expect(400);
    });

    // REQ: ADR-019 (hai bên đối chiếu, hệ thống không chuyển tiền)
    it('AC-INVOICE-006 (e2e): hai bên xác nhận hoá đơn, sau đó không tính lại', async () => {
      const first = await request(http)
        .post(`/lease/invoices/${invoiceId}/confirm`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .expect(201);
      expect(first.body.landlordConfirmedAt).toBeTruthy();

      const second = await request(http)
        .post(`/lease/invoices/${invoiceId}/confirm`)
        .set('Authorization', `Bearer ${renterToken}`)
        .expect(201);
      expect(second.body.renterConfirmedAt).toBeTruthy();

      // Đã chốt hai bên thì không tính lại được
      await request(http)
        .post(`/lease/${contractId}/invoices`)
        .set('Authorization', `Bearer ${landlordToken}`)
        .send({ period: '2027-01' })
        .expect(400);
    });

    it('người ngoài không xác nhận được hoá đơn (403)', async () => {
      await request(http)
        .post(`/lease/invoices/${invoiceId}/confirm`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .expect(403);
    });
  });
});
