import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  confirmInvoice,
  generateInvoice,
  listInvoices,
  sumInvoice,
} from './lease.invoice';

/**
 * FR-LEASE-003 (phần hoá đơn): cộng tiền từ chỉ số, hai bên đối chiếu.
 *
 * `ADR-019`: hệ thống không chuyển tiền — xác nhận chỉ là ghi nhận hai bên đã
 * thống nhất con số.
 */
describe('lease.invoice (FR-LEASE-003)', () => {
  const landlord = { id: 'owner1', role: 'LANDLORD' };
  const renter = { id: 'renter1', role: 'RENTER' };
  const outsider = { id: 'nguoi-la', role: 'RENTER' };

  const lease = {
    id: 'lease1',
    roomId: 'room1',
    landlordId: 'owner1',
    renterId: 'renter1',
    status: 'SIGNED',
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      leaseContract: {
        findUnique: jest.fn().mockResolvedValue(lease),
      },
      meterReading: { findMany: jest.fn().mockResolvedValue([]) },
      utilityInvoice: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'inv1', ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            // `id` của hoá đơn phải đứng sau `lease` vì cả hai đều có `id`
            Promise.resolve({ ...lease, id: 'inv1', ...data }),
          ),
        findMany: jest.fn().mockResolvedValue([]),
      },
      ...overrides,
    } as unknown as PrismaService;
  }

  describe('sumInvoice', () => {
    // REQ: BR-MONEY-004 (đơn giá đã chép), BR-MONEY-006 (không sai số)
    it('AC-INVOICE-001: 55 kWh × 3.500 + 12 m³ × 25.000 = 492.500', () => {
      const totals = sumInvoice([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('1234.00'),
          current: new Prisma.Decimal('1289.00'),
          unitPrice: new Prisma.Decimal('3500.00'),
        },
        {
          kind: 'WATER',
          previous: new Prisma.Decimal('100.00'),
          current: new Prisma.Decimal('112.00'),
          unitPrice: new Prisma.Decimal('25000.00'),
        },
      ]);

      expect(totals.electricityAmount).toBe('192500.00');
      expect(totals.waterAmount).toBe('300000.00');
      expect(totals.totalAmount).toBe('492500.00');
    });

    it('trả dòng chi tiết để người thuê đối chiếu từng khoản', () => {
      const totals = sumInvoice([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('0.00'),
          current: new Prisma.Decimal('10.00'),
          unitPrice: new Prisma.Decimal('3500.00'),
        },
      ]);

      expect(totals.lines).toHaveLength(1);
      expect(totals.lines[0]).toEqual({
        kind: 'ELECTRICITY',
        consumption: '10',
        unitPrice: '3500.00',
        amount: '35000.00',
      });
    });

    it('không có chỉ số thì tổng bằng 0', () => {
      const totals = sumInvoice([]);

      expect(totals.totalAmount).toBe('0.00');
      expect(totals.lines).toHaveLength(0);
    });

    it('cộng đúng khi chỉ có một loại đồng hồ', () => {
      const totals = sumInvoice([
        {
          kind: 'WATER',
          previous: new Prisma.Decimal('50.00'),
          current: new Prisma.Decimal('53.00'),
          unitPrice: new Prisma.Decimal('25000.00'),
        },
      ]);

      expect(totals.electricityAmount).toBe('0.00');
      expect(totals.waterAmount).toBe('75000.00');
      expect(totals.totalAmount).toBe('75000.00');
    });

    it('không sai số với số lẻ', () => {
      const totals = sumInvoice([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('0.00'),
          current: new Prisma.Decimal('10.10'),
          unitPrice: new Prisma.Decimal('3.33'),
        },
      ]);

      // 10.10 × 3.33 = 33.633 — Decimal giữ chính xác
      expect(totals.electricityAmount).toBe('33.63');
    });
  });

  describe('generateInvoice', () => {
    it('AC-INVOICE-002: chủ phòng lập hoá đơn từ chỉ số đã ghi', async () => {
      const prisma = makePrisma();
      (prisma.meterReading.findMany as jest.Mock).mockResolvedValue([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('1234.00'),
          current: new Prisma.Decimal('1289.00'),
          unitPrice: new Prisma.Decimal('3500.00'),
        },
      ]);

      const result = (await generateInvoice(prisma, 'lease1', landlord, {
        period: '2026-12',
      })) as Record<string, unknown>;

      expect(result.totalAmount).toBe('192500.00');
    });

    it('chưa có chỉ số thì từ chối lập hoá đơn', async () => {
      const prisma = makePrisma();

      await expect(
        generateInvoice(prisma, 'lease1', landlord, { period: '2026-12' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('người thuê không tự lập hoá đơn cho mình', async () => {
      const prisma = makePrisma();

      await expect(
        generateInvoice(prisma, 'lease1', renter, { period: '2026-12' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('người ngoài không lập được', async () => {
      const prisma = makePrisma();

      await expect(
        generateInvoice(prisma, 'lease1', outsider, { period: '2026-12' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    // Hoá đơn đã chốt hai bên thì không được tính lại
    it('AC-INVOICE-003: hoá đơn đã hai bên xác nhận thì không tính lại', async () => {
      const prisma = makePrisma();
      (prisma.meterReading.findMany as jest.Mock).mockResolvedValue([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('0.00'),
          current: new Prisma.Decimal('10.00'),
          unitPrice: new Prisma.Decimal('3500.00'),
        },
      ]);
      (prisma.utilityInvoice.findUnique as jest.Mock).mockResolvedValue({
        id: 'inv1',
        renterConfirmedAt: new Date('2026-12-05'),
        landlordConfirmedAt: new Date('2026-12-05'),
      });

      await expect(
        generateInvoice(prisma, 'lease1', landlord, { period: '2026-12' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('hoá đơn mới chỉ một bên xác nhận thì vẫn tính lại được', async () => {
      const prisma = makePrisma();
      (prisma.meterReading.findMany as jest.Mock).mockResolvedValue([
        {
          kind: 'ELECTRICITY',
          previous: new Prisma.Decimal('0.00'),
          current: new Prisma.Decimal('10.00'),
          unitPrice: new Prisma.Decimal('3500.00'),
        },
      ]);
      (prisma.utilityInvoice.findUnique as jest.Mock).mockResolvedValue({
        id: 'inv1',
        renterConfirmedAt: new Date('2026-12-05'),
        landlordConfirmedAt: null,
      });

      await expect(
        generateInvoice(prisma, 'lease1', landlord, { period: '2026-12' }),
      ).resolves.toBeDefined();
    });
  });

  describe('confirmInvoice', () => {
    function prismaWithInvoice(invoice: Record<string, unknown>) {
      return makePrisma({
        utilityInvoice: {
          findUnique: jest.fn().mockResolvedValue(invoice),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'inv1', ...data }),
            ),
          create: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
        },
      });
    }

    const invoice = {
      id: 'inv1',
      leaseId: 'lease1',
      totalAmount: new Prisma.Decimal('192500.00'),
      renterConfirmedAt: null,
      landlordConfirmedAt: null,
      lease: { landlordId: 'owner1', renterId: 'renter1' },
    };

    it('AC-INVOICE-004: chủ phòng xác nhận thì ghi mốc của chủ phòng', async () => {
      const prisma = prismaWithInvoice(invoice);

      const result = await confirmInvoice(prisma, 'inv1', landlord);

      expect(result.landlordConfirmedAt).toBeInstanceOf(Date);
      // Chỉ đụng mốc của chủ phòng, không sửa mốc người thuê
      const update = (prisma.utilityInvoice.update as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(update.data).toHaveProperty('landlordConfirmedAt');
      expect(update.data).not.toHaveProperty('renterConfirmedAt');
    });

    it('người thuê xác nhận thì ghi mốc của người thuê', async () => {
      const prisma = prismaWithInvoice(invoice);

      const result = await confirmInvoice(prisma, 'inv1', renter);

      expect(result.renterConfirmedAt).toBeInstanceOf(Date);
    });

    it('người ngoài không xác nhận được', async () => {
      const prisma = prismaWithInvoice(invoice);

      await expect(
        confirmInvoice(prisma, 'inv1', outsider),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('listInvoices', () => {
    it('người thuê xem được hoá đơn của hợp đồng mình', async () => {
      const prisma = makePrisma();
      (prisma.utilityInvoice.findMany as jest.Mock).mockResolvedValue([
        {
          id: 'inv1',
          leaseId: 'lease1',
          electricityAmount: new Prisma.Decimal('192500.00'),
          waterAmount: new Prisma.Decimal('0.00'),
          totalAmount: new Prisma.Decimal('192500.00'),
        },
      ]);

      const result = await listInvoices(prisma, 'lease1', renter);

      expect(result).toHaveLength(1);
      expect(result[0].totalAmount).toBe('192500.00');
    });

    it('người ngoài không xem được', async () => {
      const prisma = makePrisma();

      await expect(
        listInvoices(prisma, 'lease1', outsider),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
