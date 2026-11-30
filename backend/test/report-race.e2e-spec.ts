import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `API-005` — unique `(roomId, reporterId)` trên `reports` phải chặn được **hai
 * request song song**.
 *
 * **Vì sao cần test riêng:** `reportRoom` có `findFirst` rồi `create`. Hai request
 * cùng lúc có thể **cùng** lọt qua `findFirst` rồi cùng `create`; lúc đó chỉ ràng
 * buộc unique ở CSDL mới cứu được. Test đơn luồng không bao giờ chạm tới đường
 * này, nên nếu ai đó bỏ unique (hoặc bỏ nhánh `P2002`) thì test cũ vẫn xanh.
 *
 * Cần Postgres thật: ràng buộc unique là của CSDL, không mock được.
 */
describe('Báo cáo trùng khi hai request song song (API-005, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();
  const password = 'matkhau123';

  let landlordToken: string;
  let renterToken: string;
  let roomId: string;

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
        fullName: 'Chủ Trọ Report Race',
        email: `race.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      })
      .expect(201);
    landlordToken = landlord.body.accessToken as string;

    const room = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        title: `Phòng kiểm đua report ${stamp}`,
        type: 'room',
        address: `${stamp} Nguyễn Trãi, Quận 5, TP.HCM`,
        rule: 'Giữ vệ sinh',
        description:
          'Phòng rộng rãi thoáng mát, có ban công và chỗ để xe, gần trường học và chợ.',
        price: '4000000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '4000000.00',
        area: 25,
        floor: 2,
        lat: 10.75,
        lng: 106.68,
      })
      .expect(201);
    roomId = room.body.id as string;

    const renter = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Người Thuê Report Race',
        email: `race.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      })
      .expect(201);
    renterToken = renter.body.accessToken as string;
  }, 60_000);

  afterAll(async () => {
    await app.close();
  });

  // REQ: API-005 (unique chặn được hai request song song, không phải chỉ tuần tự)
  it('AC-API-040 (e2e): hai request báo cáo song song chỉ tạo MỘT dòng', async () => {
    const send = () =>
      request(http)
        .post(`/rooms/${roomId}/report`)
        .set('Authorization', `Bearer ${renterToken}`)
        .send({ reason: 'Tin có dấu hiệu lừa đảo, ảnh không đúng thực tế' });

    // Gửi đồng thời, không await từng cái — đây chính là tình huống đua
    const results = await Promise.all([send(), send()]);

    const codes = results.map((response) => response.status).sort();
    // Một cái thành công (201), cái còn lại bị chặn như lỗi nghiệp vụ (403 —
    // không phải 500: `P2002` phải được đổi thành thông điệp có nghĩa)
    expect(codes).toEqual([201, 403]);

    // Và CSDL chỉ có đúng một dòng
    const rows = await prisma.report.findMany({
      where: { roomId },
    });
    expect(rows).toHaveLength(1);
  }, 30_000);

  // Chặn tuần tự vẫn phải hoạt động (nhánh `findFirst`, không phải `P2002`)
  it('AC-API-041 (e2e): báo cáo lần hai bị từ chối', async () => {
    await request(http)
      .post(`/rooms/${roomId}/report`)
      .set('Authorization', `Bearer ${renterToken}`)
      .send({ reason: 'Báo cáo lần hai cùng phòng' })
      .expect(403);
  }, 30_000);
});
