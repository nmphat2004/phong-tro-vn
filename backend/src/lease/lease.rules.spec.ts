import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  addLeaseAmendment,
  assertDepositRule,
  createLease,
  depositMonths,
  findLeaseForActor,
  leaseEndDate,
  signLease,
} from './lease.rules';

/**
 * FR-LEASE-001: hợp đồng thuê. Trọng tâm là các luật chặn:
 * - `BR-LEASE-001`: cọc ≥ 0 và không vượt tiền thuê toàn kỳ.
 * - `BR-LEASE-002`: cọc trên 2 tháng phải có lý do.
 * - `BR-LEASE-004`: đủ hai bên xác nhận thì khoá, không sửa; đổi thì làm phụ lục.
 * - `BR-LEASE-008`: mọi số tiền chép từ `Room`, không nhận từ người dùng.
 */
describe('lease.rules (FR-LEASE-001)', () => {
  const owner = { id: 'owner1', role: 'LANDLORD' };
  const renter = { id: 'renter1', role: 'RENTER' };

  const room = {
    id: 'room1',
    ownerId: 'owner1',
    price: new Prisma.Decimal('3500000.00'),
    deposit: new Prisma.Decimal('3500000.00'),
    electricityCost: new Prisma.Decimal('3500.00'),
    waterCost: new Prisma.Decimal('25000.00'),
    waterChargeType: 'PER_M3',
    deletedAt: null,
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      room: { findUnique: jest.fn().mockResolvedValue(room) },
      user: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'renter1', isDeleted: false }),
      },
      leaseContract: {
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'lease1', ...data }),
          ),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      leaseAmendment: { create: jest.fn() },
      ...overrides,
    } as unknown as PrismaService;
  }

  describe('ngày kết thúc', () => {
    it('AC-LEASE-001: thuê 12 tháng từ 01/01/2026 hết hạn 31/12/2026', () => {
      const start = new Date('2026-01-01T00:00:00.000Z');
      const end = leaseEndDate(start, 12);

      expect(end.toISOString().slice(0, 10)).toBe('2026-12-31');
    });

    it('thuê 1 tháng từ 15/03 hết hạn 14/04 (không phải 15/04)', () => {
      const start = new Date('2026-03-15T00:00:00.000Z');
      const end = leaseEndDate(start, 1);

      expect(end.toISOString().slice(0, 10)).toBe('2026-04-14');
    });
  });

  describe('tiền cọc', () => {
    it('đếm được số tháng cọc', () => {
      expect(
        depositMonths(
          new Prisma.Decimal('7000000.00'),
          new Prisma.Decimal('3500000.00'),
        ),
      ).toBe(2);
    });

    it('không chia cho 0 khi tiền thuê bằng 0', () => {
      expect(
        depositMonths(new Prisma.Decimal('0.00'), new Prisma.Decimal('0.00')),
      ).toBe(0);
    });

    // REQ: BR-LEASE-001
    it('AC-LEASE-002: cọc âm bị từ chối', () => {
      expect(() =>
        assertDepositRule({
          deposit: new Prisma.Decimal('-1.00'),
          monthlyRent: new Prisma.Decimal('3500000.00'),
          months: 12,
        }),
      ).toThrow(BadRequestException);
    });

    it('cọc vượt tiền thuê toàn kỳ bị từ chối', () => {
      expect(() =>
        assertDepositRule({
          deposit: new Prisma.Decimal('40000000.00'),
          monthlyRent: new Prisma.Decimal('3000000.00'),
          months: 12,
        }),
      ).toThrow(/lớn hơn tiền thuê/i);
    });

    // REQ: BR-LEASE-002
    it('AC-LEASE-003: cọc trên 2 tháng mà không có lý do thì bị từ chối', () => {
      expect(() =>
        assertDepositRule({
          deposit: new Prisma.Decimal('10500000.00'),
          monthlyRent: new Prisma.Decimal('3500000.00'),
          months: 12,
        }),
      ).toThrow(/trên 2 tháng phải ghi lý do/i);
    });

    it('cọc trên 2 tháng có lý do dài thì được chấp nhận', () => {
      expect(() =>
        assertDepositRule({
          deposit: new Prisma.Decimal('10500000.00'),
          monthlyRent: new Prisma.Decimal('3500000.00'),
          months: 12,
          terms: ['Cọc 3 tháng vì nhà vừa sửa nội thất mới toàn bộ'],
        }),
      ).not.toThrow();
    });
  });

  describe('createLease', () => {
    // REQ: BR-LEASE-008 (số tiền chép từ Room, không nhận từ người dùng)
    it('AC-LEASE-004: tiền trong hợp đồng chép từ phòng, không từ tham số', async () => {
      const prisma = makePrisma();

      const result = await createLease(prisma, owner, {
        roomId: 'room1',
        renterId: 'renter1',
        startDate: '2026-12-01',
        months: 12,
      });

      const create = (prisma.leaseContract.create as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(String(create.data.monthlyRent)).toBe('3500000');
      expect(String(create.data.deposit)).toBe('3500000');
      expect(String(create.data.electricityCost)).toBe('3500');
      // Trả ra API là chuỗi thập phân (BR-MONEY-002)
      expect(result.monthlyRent).toBe('3500000.00');
    });

    it('người không phải chủ phòng thì Forbidden', async () => {
      const prisma = makePrisma();

      await expect(
        createLease(
          prisma,
          { id: 'nguoi-khac', role: 'RENTER' },
          {
            roomId: 'room1',
            renterId: 'renter1',
            startDate: '2026-12-01',
            months: 12,
          },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('không tạo hợp đồng cho chính chủ phòng', async () => {
      const prisma = makePrisma();

      await expect(
        createLease(prisma, owner, {
          roomId: 'room1',
          renterId: 'owner1',
          startDate: '2026-12-01',
          months: 12,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('kỳ hạn 0 tháng bị từ chối', async () => {
      const prisma = makePrisma();

      await expect(
        createLease(prisma, owner, {
          roomId: 'room1',
          renterId: 'renter1',
          startDate: '2026-12-01',
          months: 0,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('signLease', () => {
    function prismaWithContract(contract: Record<string, unknown>) {
      return makePrisma({
        leaseContract: {
          findUnique: jest.fn().mockResolvedValue(contract),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'lease1', ...contract, ...data }),
            ),
        },
      });
    }

    const draft = {
      id: 'lease1',
      status: 'DRAFT',
      landlordId: 'owner1',
      renterId: 'renter1',
      signedByLandlordAt: null,
      signedByRenterAt: null,
    };

    it('AC-LEASE-005: một bên ký thì vẫn DRAFT, chưa khoá', async () => {
      const prisma = prismaWithContract(draft);

      const result = await signLease(prisma, 'lease1', owner);

      expect(result.status).toBe('DRAFT');
      const update = (prisma.leaseContract.update as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(update.data.signedByLandlordAt).toBeInstanceOf(Date);
      expect(update.data.signedByRenterAt).toBeNull();
    });

    it('AC-LEASE-006: đủ hai bên ký thì SIGNED và có signedAt', async () => {
      const prisma = prismaWithContract({
        ...draft,
        signedByLandlordAt: new Date('2026-11-01'),
      });

      const result = await signLease(prisma, 'lease1', renter);

      expect(result.status).toBe('SIGNED');
      expect(result.signedAt).toBeInstanceOf(Date);
    });

    // REQ: BR-LEASE-004 (hợp đồng đã ký không sửa/ký lại)
    it('hợp đồng đã SIGNED thì không ký lại được', async () => {
      const prisma = prismaWithContract({ ...draft, status: 'SIGNED' });

      await expect(signLease(prisma, 'lease1', owner)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('người ngoài không ký được', async () => {
      const prisma = prismaWithContract(draft);

      await expect(
        signLease(prisma, 'lease1', { id: 'nguoi-la', role: 'RENTER' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('addLeaseAmendment', () => {
    // REQ: BR-LEASE-004 (đổi hợp đồng đã ký thì làm phụ lục, giữ bản cũ)
    it('AC-LEASE-007: chủ phòng thêm phụ lục có lý do', async () => {
      const prisma = makePrisma({
        leaseContract: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'lease1',
            status: 'SIGNED',
            landlordId: 'owner1',
          }),
        },
        leaseAmendment: { create: jest.fn().mockResolvedValue({ id: 'am1' }) },
      });

      await addLeaseAmendment(prisma, 'lease1', owner, {
        reason: 'Hai bên thoả thuận giảm giá thuê từ tháng 7',
        changes: { monthlyRent: { from: '3500000.00', to: '3200000.00' } },
      });

      const created = (
        prisma as unknown as { leaseAmendment: { create: jest.Mock } }
      ).leaseAmendment.create;
      expect(created).toHaveBeenCalled();
    });

    it('lý do quá ngắn thì bị từ chối', async () => {
      const prisma = makePrisma({
        leaseContract: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'lease1',
            status: 'SIGNED',
            landlordId: 'owner1',
          }),
        },
      });

      await expect(
        addLeaseAmendment(prisma, 'lease1', owner, {
          reason: 'ngắn',
          changes: {},
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('người thuê không thêm được phụ lục', async () => {
      const prisma = makePrisma({
        leaseContract: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'lease1',
            status: 'SIGNED',
            landlordId: 'owner1',
          }),
        },
      });

      await expect(
        addLeaseAmendment(prisma, 'lease1', renter, {
          reason: 'Tôi muốn giảm giá thuê vì phòng hỏng',
          changes: {},
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('findLeaseForActor', () => {
    const contract = {
      id: 'lease1',
      landlordId: 'owner1',
      renterId: 'renter1',
      room: { id: 'room1', title: 'P1', address: 'A', area: 20 },
      landlord: { id: 'owner1', fullName: 'A', email: 'a@x.vn' },
      renter: { id: 'renter1', fullName: 'B', email: 'b@x.vn' },
      amendments: [],
    };

    it('hai bên xem được', async () => {
      const prisma = makePrisma({
        leaseContract: { findUnique: jest.fn().mockResolvedValue(contract) },
      });

      await expect(
        findLeaseForActor(prisma, 'lease1', owner),
      ).resolves.toBeDefined();
      await expect(
        findLeaseForActor(prisma, 'lease1', renter),
      ).resolves.toBeDefined();
    });

    it('người ngoài không xem được', async () => {
      const prisma = makePrisma({
        leaseContract: { findUnique: jest.fn().mockResolvedValue(contract) },
      });

      await expect(
        findLeaseForActor(prisma, 'lease1', { id: 'nguoi-la', role: 'RENTER' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
