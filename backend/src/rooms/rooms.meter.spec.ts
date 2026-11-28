import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  consumption,
  listMeterReadings,
  monthStart,
  recordMeterReading,
  usageCharge,
} from './rooms.meter';

/**
 * FR-LEASE-003 (bản gọn): chủ phòng ghi chỉ số điện/nước theo tháng; tiêu thụ =
 * chỉ số mới − cũ, tiền = tiêu thụ × đơn giá đã chép lại.
 */
describe('rooms.meter (FR-LEASE-003)', () => {
  const owner = { id: 'owner1', role: 'LANDLORD' };
  const room = { id: 'room1', ownerId: 'owner1', deletedAt: null };

  function makePrisma(
    overrides: {
      room?: unknown;
      existing?: unknown;
      readings?: unknown[];
    } = {},
  ) {
    const prisma = {
      room: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            overrides.room === undefined ? room : overrides.room,
          ),
      },
      meterReading: {
        upsert: jest
          .fn()
          .mockImplementation(
            ({ create }: { create: Record<string, unknown> }) =>
              Promise.resolve({ id: 'mr1', ...create }),
          ),
        findMany: jest.fn().mockResolvedValue(overrides.readings ?? []),
      },
    };
    return prisma as unknown as PrismaService & {
      meterReading: { upsert: jest.Mock; findMany: jest.Mock };
    };
  }

  const baseInput = {
    kind: 'ELECTRICITY' as const,
    period: '2026-11',
    previous: '1234.00',
    current: '1289.00',
    unitPrice: '3500.00',
  };

  describe('monthStart', () => {
    it('đưa mọi ngày về ngày 1 của tháng theo UTC', () => {
      expect(monthStart('2026-11-23').toISOString()).toBe(
        '2026-11-01T00:00:00.000Z',
      );
      expect(monthStart('2026-11').toISOString()).toBe(
        '2026-11-01T00:00:00.000Z',
      );
    });

    it('tháng không hợp lệ thì BadRequest', () => {
      expect(() => monthStart('khong-phai-thang')).toThrow(BadRequestException);
    });
  });

  describe('tính tiêu thụ và thành tiền', () => {
    // REQ: BR-LEASE-010, BR-MONEY-006
    it('AC-METER-001: 1234 → 1289 = 55 kWh', () => {
      const result = consumption({
        previous: new Prisma.Decimal('1234.00'),
        current: new Prisma.Decimal('1289.00'),
      });

      expect(result.toString()).toBe('55');
    });

    it('AC-METER-002: 55 kWh × 3.500 đ = 192.500 đ', () => {
      const result = usageCharge({
        previous: new Prisma.Decimal('1234.00'),
        current: new Prisma.Decimal('1289.00'),
        unitPrice: new Prisma.Decimal('3500.00'),
      });

      expect(result.toString()).toBe('192500');
    });

    it('không sai số với số lẻ (0.01 + nhiều lần)', () => {
      const result = usageCharge({
        previous: new Prisma.Decimal('0.00'),
        current: new Prisma.Decimal('10.10'),
        unitPrice: new Prisma.Decimal('3.33'),
      });

      // 10.10 × 3.33 = 33.633; Decimal giữ chính xác, number sẽ ra 33.63299…
      expect(result.toString()).toBe('33.633');
    });
  });

  describe('recordMeterReading', () => {
    it('AC-METER-003: chủ phòng ghi được, lưu đơn giá đã chép', async () => {
      const prisma = makePrisma();

      await recordMeterReading(prisma, 'room1', owner, baseInput);

      expect(prisma.meterReading.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            roomId_kind_period: {
              roomId: 'room1',
              kind: 'ELECTRICITY',
              period: new Date('2026-11-01T00:00:00.000Z'),
            },
          },
          create: expect.objectContaining({
            roomId: 'room1',
            unitPrice: new Prisma.Decimal('3500.00'),
          }) as unknown,
        }),
      );
    });

    // REQ: BR-LEASE-010 (chỉ số mới ≥ cũ, sai thì từ chối chứ không tự sửa)
    it('AC-METER-004: chỉ số mới nhỏ hơn cũ thì BadRequest', async () => {
      const prisma = makePrisma();

      await expect(
        recordMeterReading(prisma, 'room1', owner, {
          ...baseInput,
          previous: '1289.00',
          current: '1234.00',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.meterReading.upsert).not.toHaveBeenCalled();
    });

    it('chỉ số âm thì BadRequest', async () => {
      const prisma = makePrisma();

      await expect(
        recordMeterReading(prisma, 'room1', owner, {
          ...baseInput,
          previous: '-5.00',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('người không phải chủ phòng thì Forbidden', async () => {
      const prisma = makePrisma();

      await expect(
        recordMeterReading(
          prisma,
          'room1',
          { id: 'nguoi-khac', role: 'RENTER' },
          baseInput,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('nhập lại cùng tháng thì sửa dòng cũ, không tạo thêm', async () => {
      const prisma = makePrisma();

      await recordMeterReading(prisma, 'room1', owner, baseInput);
      await recordMeterReading(prisma, 'room1', owner, {
        ...baseInput,
        current: '1300.00',
      });

      // Cả hai lần đều đi qua `upsert` với cùng khoá (roomId, kind, period)
      const calls = prisma.meterReading.upsert.mock.calls as [
        { where: { roomId_kind_period: { period: Date } } },
      ][];
      expect(calls).toHaveLength(2);
      expect(calls[0][0].where.roomId_kind_period.period).toEqual(
        calls[1][0].where.roomId_kind_period.period,
      );
    });
  });

  describe('listMeterReadings', () => {
    it('trả tiêu thụ và thành tiền dạng chuỗi', async () => {
      const prisma = makePrisma({
        readings: [
          {
            id: 'mr1',
            kind: 'ELECTRICITY',
            period: new Date('2026-11-01T00:00:00.000Z'),
            previous: new Prisma.Decimal('1234.00'),
            current: new Prisma.Decimal('1289.00'),
            unitPrice: new Prisma.Decimal('3500.00'),
            note: null,
            createdAt: new Date('2026-11-05T00:00:00.000Z'),
          },
        ],
      });

      const result = await listMeterReadings(prisma, 'room1', owner);

      expect(result).toEqual([
        expect.objectContaining({
          kind: 'ELECTRICITY',
          previous: '1234',
          current: '1289',
          consumption: '55',
          charge: '192500',
        }) as unknown,
      ]);
    });

    it('người thuê không xem được (bản gọn chưa có hợp đồng để biết ai thuê)', async () => {
      const prisma = makePrisma();

      await expect(
        listMeterReadings(prisma, 'room1', { id: 'renter1', role: 'RENTER' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('quản trị xem được để hỗ trợ khiếu nại', async () => {
      const prisma = makePrisma();

      await expect(
        listMeterReadings(prisma, 'room1', { id: 'admin1', role: 'ADMIN' }),
      ).resolves.toEqual([]);
    });
  });
});
