import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  computeSettlement,
  confirmSettlement,
  createSettlement,
} from './lease.settlement';

/**
 * FR-LEASE-005: tất toán trả phòng.
 *
 * Đây là chỗ dễ mất tiền của người dùng nhất, nên kiểm kỹ ba nhóm:
 * - `BR-LEASE-003`: số trả lại = cọc − nợ − hư hỏng; **không bao giờ âm**.
 * - `BR-LEASE-005`: chỉ trừ hư hỏng khi có biên bản đủ hai bên, và **mục hư
 *   hỏng phải có trong biên bản** — không cho trừ khoản không ai ghi nhận.
 * - `BR-LEASE-013`: còn khiếu nại mở thì **chưa chốt** được.
 */
describe('lease.settlement (FR-LEASE-005)', () => {
  const landlord = { id: 'owner1', role: 'LANDLORD' };
  const renter = { id: 'renter1', role: 'RENTER' };
  const outsider = { id: 'nguoi-la', role: 'RENTER' };

  const lease = {
    id: 'lease1',
    landlordId: 'owner1',
    renterId: 'renter1',
    deposit: new Prisma.Decimal('7000000.00'),
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      leaseContract: {
        findUnique: jest.fn().mockResolvedValue(lease),
        update: jest.fn().mockResolvedValue({}),
      },
      moveInReport: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'r1',
          landlordConfirmedAt: new Date(),
          renterConfirmedAt: new Date(),
          items: [
            { area: 'Điều hoà phòng ngủ' },
            { area: 'Tường phòng khách' },
          ],
        }),
      },
      leaseSettlement: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'st1', ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'st1', ...data }),
          ),
        delete: jest.fn().mockResolvedValue({}),
      },
      dispute: { count: jest.fn().mockResolvedValue(0) },
      // `ENG-030`: chốt tất toán thì ẩn tin (đang `RENTED` → `AVAILABLE`)
      room: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      ...overrides,
    } as unknown as PrismaService;
  }

  describe('computeSettlement', () => {
    // REQ: BR-LEASE-003 (cọc − nợ − hư hỏng)
    it('AC-SETTLE-001: cọc 7tr − nợ 250k − hư hỏng 500k = trả lại 6.250.000', () => {
      const result = computeSettlement({
        depositHeld: new Prisma.Decimal('7000000.00'),
        unpaidUtilities: new Prisma.Decimal('250000.00'),
        damages: [{ amount: new Prisma.Decimal('500000.00') }],
      });

      expect(result.refundAmount).toBe('6250000.00');
      expect(result.exceedsDeposit).toBe(false);
      expect(result.outstandingAmount).toBe('0.00');
    });

    it('không trừ gì thì trả lại đủ cọc', () => {
      const result = computeSettlement({
        depositHeld: new Prisma.Decimal('7000000.00'),
        unpaidUtilities: new Prisma.Decimal('0'),
        damages: [],
      });

      expect(result.refundAmount).toBe('7000000.00');
    });

    // Điểm cốt lõi: "trả lại -500.000đ" là con số vô nghĩa với người dùng
    it('AC-SETTLE-002: trừ vượt cọc thì KHÔNG trả số âm mà báo còn nợ', () => {
      const result = computeSettlement({
        depositHeld: new Prisma.Decimal('1000000.00'),
        unpaidUtilities: new Prisma.Decimal('800000.00'),
        damages: [{ amount: new Prisma.Decimal('700000.00') }],
      });

      // Cọc 1tr, trừ 1.5tr → trả lại 0, còn nợ 500k
      expect(result.refundAmount).toBe('0.00');
      expect(result.exceedsDeposit).toBe(true);
      expect(result.outstandingAmount).toBe('500000.00');
    });

    it('cộng đúng nhiều mục hư hỏng', () => {
      const result = computeSettlement({
        depositHeld: new Prisma.Decimal('5000000.00'),
        unpaidUtilities: new Prisma.Decimal('0'),
        damages: [
          { amount: new Prisma.Decimal('300000.00') },
          { amount: new Prisma.Decimal('200000.00') },
        ],
      });

      expect(result.damageTotal).toBe('500000.00');
      expect(result.refundAmount).toBe('4500000.00');
    });

    it('trừ đúng bằng cọc thì trả lại 0, không tính là vượt', () => {
      const result = computeSettlement({
        depositHeld: new Prisma.Decimal('1000000.00'),
        unpaidUtilities: new Prisma.Decimal('1000000.00'),
        damages: [],
      });

      expect(result.refundAmount).toBe('0.00');
      expect(result.exceedsDeposit).toBe(false);
    });
  });

  describe('createSettlement', () => {
    it('AC-SETTLE-003: chủ phòng lập tất toán, tiền tính ở server', async () => {
      const prisma = makePrisma();

      await createSettlement(prisma, 'lease1', landlord, {
        unpaidUtilities: '250000.00',
        damages: [
          {
            area: 'Điều hoà phòng ngủ',
            amount: '500000.00',
            note: 'Hỏng board',
          },
        ],
      });

      const create = (prisma.leaseSettlement.create as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(String(create.data.depositHeld)).toBe('7000000');
      expect(String(create.data.refundAmount)).toBe('6250000');
      expect(create.data.status).toBe('DRAFT');
    });

    // REQ: BR-LEASE-005 (mục hư hỏng PHẢI có trong biên bản)
    it('AC-SETTLE-004: trừ khoản KHÔNG có trong biên bản thì bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        createSettlement(prisma, 'lease1', landlord, {
          damages: [{ area: 'Cửa sổ phòng bếp', amount: '500000.00' }],
        }),
      ).rejects.toThrow(/không có trong biên bản/i);
    });

    it('chưa có biên bản đủ hai bên thì không được trừ hư hỏng', async () => {
      const prisma = makePrisma({
        moveInReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'r1',
            landlordConfirmedAt: new Date(),
            renterConfirmedAt: null,
            items: [{ area: 'Điều hoà phòng ngủ' }],
          }),
        },
      });

      await expect(
        createSettlement(prisma, 'lease1', landlord, {
          damages: [{ area: 'Điều hoà phòng ngủ', amount: '500000.00' }],
        }),
      ).rejects.toThrow(/không được trừ cọc/i);
    });

    it('không trừ hư hỏng thì KHÔNG cần biên bản', async () => {
      const prisma = makePrisma({
        moveInReport: { findUnique: jest.fn().mockResolvedValue(null) },
      });

      await expect(
        createSettlement(prisma, 'lease1', landlord, {
          unpaidUtilities: '250000.00',
        }),
      ).resolves.toBeDefined();
    });

    it('người thuê không tự lập bản tất toán được', async () => {
      const prisma = makePrisma();

      await expect(
        createSettlement(prisma, 'lease1', renter, {}),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('người ngoài không lập được', async () => {
      const prisma = makePrisma();

      await expect(
        createSettlement(prisma, 'lease1', outsider, {}),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('tiền âm bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        createSettlement(prisma, 'lease1', landlord, {
          unpaidUtilities: '-100000.00',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('bản tất toán đã chốt thì không sửa được', async () => {
      const prisma = makePrisma({
        leaseSettlement: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'st1',
            completedAt: new Date(),
          }),
          create: jest.fn(),
          delete: jest.fn(),
        },
      });

      await expect(
        createSettlement(prisma, 'lease1', landlord, {}),
      ).rejects.toThrow(/đã được cả hai bên chốt/i);
    });
  });

  describe('confirmSettlement', () => {
    function prismaWithSettlement(overrides: Record<string, unknown> = {}) {
      return makePrisma({
        leaseSettlement: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'st1',
            leaseId: 'lease1',
            landlordConfirmedAt: null,
            renterConfirmedAt: null,
            completedAt: null,
            status: 'DRAFT',
            lease: {
              id: 'lease1',
              roomId: 'room1',
              landlordId: 'owner1',
              renterId: 'renter1',
            },
            ...overrides,
          }),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'st1', ...data }),
            ),
        },
      });
    }

    it('AC-SETTLE-005: một bên xác nhận thì chưa chốt', async () => {
      const prisma = prismaWithSettlement();

      const result = (await confirmSettlement(
        prisma,
        'st1',
        landlord,
      )) as Record<string, unknown>;

      expect(result.landlordConfirmedAt).toBeInstanceOf(Date);
      expect(result.completedAt).toBeNull();
      const leaseUpdate = (
        prisma as unknown as { leaseContract: { update: jest.Mock } }
      ).leaseContract.update;
      expect(leaseUpdate).not.toHaveBeenCalled();
    });

    it('AC-SETTLE-006: cả hai xác nhận thì chốt và ĐÓNG hợp đồng', async () => {
      const prisma = prismaWithSettlement({
        landlordConfirmedAt: new Date('2027-12-01'),
      });

      const result = (await confirmSettlement(prisma, 'st1', renter)) as Record<
        string,
        unknown
      >;

      expect(result.completedAt).toBeInstanceOf(Date);
      expect(result.status).toBe('CONFIRMED');
      // Spec: "chốt thì đóng hợp đồng"
      const leaseUpdate = (
        prisma as unknown as { leaseContract: { update: jest.Mock } }
      ).leaseContract.update;
      expect(leaseUpdate).toHaveBeenCalledWith({
        where: { id: 'lease1' },
        data: { status: 'ENDED' },
      });
    });

    /**
     * `ENG-030`: comment cũ ghi "ẩn tin" nhưng code **chỉ đóng hợp đồng**. Phòng
     * đã trả vẫn nằm trong danh sách tìm kiếm với trạng thái sẵn có, nên người
     * thuê mới gọi hỏi một phòng không còn.
     */
    it('AC-SETTLE-020: chốt tất toán thì ẩn tin đang RENTED', async () => {
      const prisma = prismaWithSettlement({
        landlordConfirmedAt: new Date('2027-12-01'),
      });

      await confirmSettlement(prisma, 'st1', renter);

      const roomUpdate = (
        prisma as unknown as { room: { updateMany: jest.Mock } }
      ).room.updateMany;
      expect(roomUpdate).toHaveBeenCalledWith({
        where: { id: 'room1', status: 'RENTED' },
        data: { status: 'AVAILABLE' },
      });
    });

    // Không ghi đè lựa chọn riêng của chủ phòng
    it('AC-SETTLE-021: chỉ ẩn tin đang RENTED, không đụng HIDDEN', async () => {
      const prisma = prismaWithSettlement({
        landlordConfirmedAt: new Date('2027-12-01'),
      });

      await confirmSettlement(prisma, 'st1', renter);

      const roomUpdate = (
        prisma as unknown as { room: { updateMany: jest.Mock } }
      ).room.updateMany;
      // Điều kiện `status: 'RENTED'` trong `where` chính là điều bảo vệ này
      const where = roomUpdate.mock.calls[0][0].where as { status: string };
      expect(where.status).toBe('RENTED');
    });

    // Một bên xác nhận thì CHƯA ẩn tin
    it('AC-SETTLE-022: chưa đủ hai bên thì chưa ẩn tin', async () => {
      const prisma = prismaWithSettlement();

      await confirmSettlement(prisma, 'st1', renter);

      const roomUpdate = (
        prisma as unknown as { room: { updateMany: jest.Mock } }
      ).room.updateMany;
      expect(roomUpdate).not.toHaveBeenCalled();
    });

    // REQ: BR-LEASE-013 (còn khiếu nại mở thì chưa chốt được)
    it('AC-SETTLE-007: còn khiếu nại mở thì KHÔNG chốt được', async () => {
      const prisma = prismaWithSettlement();
      // `dispute.count` phải ghi đè trên chính object prisma, không qua overrides
      // của `leaseSettlement`
      (prisma as unknown as { dispute: { count: jest.Mock } }).dispute.count =
        jest.fn().mockResolvedValue(2);

      await expect(
        confirmSettlement(prisma as unknown as PrismaService, 'st1', landlord),
      ).rejects.toThrow(/2 khiếu nại đang mở/i);
    });

    it('người ngoài không xác nhận được', async () => {
      const prisma = prismaWithSettlement();

      await expect(
        confirmSettlement(prisma, 'st1', outsider),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
