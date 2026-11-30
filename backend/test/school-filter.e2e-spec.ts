import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `FR-SEARCH-002` / `ENG-033` qua HTTP thật: lọc danh sách tin theo trường.
 *
 * Trước đây `GET /analytics/schools` trả trường gần một toạ độ, nhưng người tìm
 * phòng **không lọc được** danh sách tin theo trường.
 *
 * Cần Postgres đang chạy và đã `prisma migrate deploy`.
 */
describe('Lọc tin gần trường (FR-SEARCH-002, e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let prisma: PrismaService;

  const stamp = Date.now();

  /** Trường giả trong cache — không gọi OpenStreetMap khi test. */
  const school = {
    osmId: `node/test-${stamp}`,
    name: `Trường kiểm thử ${stamp}`,
    // Toạ độ trung tâm TP.HCM
    lat: 10.7725,
    lng: 106.6578,
    gridKey: `test-${stamp}`,
  };

  let nearRoomId: string;
  let farRoomId: string;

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

    await prisma.poiSchool.create({ data: school });

    const landlord = await request(http)
      .post('/auth/register')
      .send({
        fullName: 'Chủ Trọ Gần Trường',
        email: `school.landlord.${stamp}@example.com`,
        password: 'matkhau123',
        role: 'LANDLORD',
      })
      .expect(201);
    const token = landlord.body.accessToken as string;

    const base = {
      type: 'room',
      rule: 'Giữ vệ sinh chung',
      description:
        'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp sinh viên và người đi làm.',
      price: '3500000.00',
      electricityCost: '3500.00',
      waterCost: '25000.00',
      waterChargeType: 'PER_M3',
      deposit: '3500000.00',
      area: 20,
    };

    // Cách trường khoảng 1 km
    const near = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...base,
        title: `Phòng gần trường ${stamp}`,
        address: `${stamp} Lê Lợi, Quận 1, TP.HCM`,
        lat: 10.7815,
        lng: 106.6608,
      })
      .expect(201);
    nearRoomId = near.body.id as string;

    // Hà Nội — cách hàng trăm km
    const far = await request(http)
      .post('/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...base,
        title: `Phòng xa trường ${stamp}`,
        address: `${stamp} Trần Duy Hưng, Cầu Giấy, Hà Nội`,
        lat: 21.03,
        lng: 105.85,
      })
      .expect(201);
    farRoomId = far.body.id as string;
  }, 60_000);

  afterAll(async () => {
    await prisma.poiSchool.deleteMany({ where: { osmId: school.osmId } });
    await app.close();
  });

  // REQ: FR-SEARCH-002 (chỉ trả tin trong bán kính trường)
  it('AC-SEARCH-010 (e2e): lọc theo trường chỉ trả tin ở gần', async () => {
    const res = await request(http)
      .get('/rooms')
      .query({ nearSchoolId: school.osmId, schoolRadiusKm: 3, limit: 100 })
      .expect(200);

    const ids = (res.body.data as { id: string }[]).map((room) => room.id);
    expect(ids).toContain(nearRoomId);
    expect(ids).not.toContain(farRoomId);
  }, 30_000);

  // Gắn khoảng cách để web hiện "cách trường 1,2 km"
  it('AC-SEARCH-011 (e2e): tin trả về kèm khoảng cách tới trường', async () => {
    const res = await request(http)
      .get('/rooms')
      .query({ nearSchoolId: school.osmId, limit: 100 })
      .expect(200);

    const near = (
      res.body.data as {
        id: string;
        nearSchool?: { name: string; distanceKm: number };
      }[]
    ).find((room) => room.id === nearRoomId);

    expect(near?.nearSchool?.name).toBe(school.name);
    expect(near?.nearSchool?.distanceKm).toBeLessThan(3);
  }, 30_000);

  // `meta.total` chưa tính lọc → web phải biết để không hiện "trang 3/12" sai
  it('AC-SEARCH-012 (e2e): meta nói rõ đang lọc theo trường', async () => {
    const res = await request(http)
      .get('/rooms')
      .query({ nearSchoolId: school.osmId, limit: 100 })
      .expect(200);

    expect(res.body.meta.schoolFiltered).toBe(true);
    expect(res.body.meta.schoolRadiusKm).toBe(3);
  }, 30_000);

  // Trường không có trong cache: báo 400, KHÔNG lặng lẽ bỏ bộ lọc
  it('AC-SEARCH-013 (e2e): trường không tồn tại thì 400, không bỏ lọc im lặng', async () => {
    await request(http)
      .get('/rooms')
      .query({ nearSchoolId: 'node/khong-ton-tai' })
      .expect(400);
  });

  // Không truyền nearSchoolId thì hành vi cũ không đổi
  it('AC-SEARCH-014 (e2e): không lọc trường thì trả cả tin xa', async () => {
    const res = await request(http)
      .get('/rooms')
      .query({ limit: 100 })
      .expect(200);

    const ids = (res.body.data as { id: string }[]).map((room) => room.id);
    expect(ids).toContain(nearRoomId);
    expect(ids).toContain(farRoomId);
    expect(res.body.meta.schoolFiltered).toBeUndefined();
  }, 30_000);
});
