import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  CONDITIONS_REQUIRING_IMAGE,
  assertCanDeductDeposit,
  confirmMoveInReport,
  createMoveInReport,
  isReportComplete,
  validateMoveInItems,
} from './lease.move-in';

/**
 * FR-LEASE-002: biên bản nhận phòng.
 *
 * Đây là chứng từ DUY NHẤT để sau này trừ cọc vì hư hỏng (`BR-LEASE-005`).
 * Biên bản lỏng lẻo = hai bên cãi nhau không có căn cứ, và bên yếu thế (thường
 * là người thuê) chịu thiệt.
 */
describe('lease.move-in (FR-LEASE-002)', () => {
  const landlord = { id: 'owner1', role: 'LANDLORD' };
  const renter = { id: 'renter1', role: 'RENTER' };
  const outsider = { id: 'nguoi-la', role: 'RENTER' };

  const lease = {
    id: 'lease1',
    landlordId: 'owner1',
    renterId: 'renter1',
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      leaseContract: { findUnique: jest.fn().mockResolvedValue(lease) },
      moveInReport: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'report1', ...data }),
          ),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 'report1', ...data }),
          ),
        delete: jest.fn().mockResolvedValue({}),
      },
      ...overrides,
    } as unknown as PrismaService;
  }

  const goodItem = {
    area: 'Điều hoà phòng ngủ',
    condition: 'GOOD' as const,
    imageUrls: ['https://res.cloudinary.com/demo/dieu-hoa.jpg'],
  };

  const damagedItem = {
    area: 'Tường phòng khách',
    condition: 'DAMAGED' as const,
    imageUrls: ['https://res.cloudinary.com/demo/tuong.jpg'],
    note: 'Vết ố lớn góc trái',
  };

  describe('validateMoveInItems', () => {
    it('biên bản có ít nhất một dòng thì hợp lệ', () => {
      expect(() => validateMoveInItems([goodItem])).not.toThrow();
    });

    it('biên bản rỗng bị từ chối', () => {
      expect(() => validateMoveInItems([])).toThrow(BadRequestException);
    });

    it('dòng không ghi khu vực bị từ chối', () => {
      expect(() => validateMoveInItems([{ ...goodItem, area: '   ' }])).toThrow(
        BadRequestException,
      );
    });

    // REQ: BR-LEASE-009 (hư hỏng không có ảnh là lời nói suông)
    it('AC-MOVEIN-001: tình trạng HƯ HỎNG mà không có ảnh thì bị từ chối', () => {
      expect(() =>
        validateMoveInItems([{ ...damagedItem, imageUrls: [] }]),
      ).toThrow(/phải có ít nhất một ảnh/i);
    });

    it('tình trạng hao mòn cũng phải có ảnh', () => {
      expect(() =>
        validateMoveInItems([
          { area: 'Sàn gỗ', condition: 'MINOR_WEAR', imageUrls: [] },
        ]),
      ).toThrow(/phải có ít nhất một ảnh/i);
    });

    it('tình trạng TỐT thì không bắt buộc ảnh', () => {
      expect(() =>
        validateMoveInItems([
          { area: 'Trần nhà', condition: 'GOOD', imageUrls: [] },
        ]),
      ).not.toThrow();
    });

    it('hai dòng cùng khu vực bị từ chối — dữ liệu rác khó đối chiếu', () => {
      expect(() =>
        validateMoveInItems([
          goodItem,
          { ...goodItem, area: 'ĐIỀU HOÀ PHÒNG NGỦ' },
        ]),
      ).toThrow(/chỉ được liệt kê một lần/i);
    });

    it('cấu hình: hư hỏng và hao mòn đều cần ảnh', () => {
      expect(CONDITIONS_REQUIRING_IMAGE).toEqual(['DAMAGED', 'MINOR_WEAR']);
    });
  });

  describe('isReportComplete', () => {
    // REQ: BR-LEASE-005 (chỉ cả hai bên xác nhận mới là chứng từ)
    it('AC-MOVEIN-002: chỉ một bên xác nhận thì CHƯA đủ', () => {
      expect(
        isReportComplete({
          landlordConfirmedAt: new Date(),
          renterConfirmedAt: null,
        }),
      ).toBe(false);
    });

    it('cả hai bên xác nhận thì đủ', () => {
      expect(
        isReportComplete({
          landlordConfirmedAt: new Date(),
          renterConfirmedAt: new Date(),
        }),
      ).toBe(true);
    });

    it('chưa ai xác nhận thì chưa đủ', () => {
      expect(
        isReportComplete({
          landlordConfirmedAt: null,
          renterConfirmedAt: null,
        }),
      ).toBe(false);
    });
  });

  describe('createMoveInReport', () => {
    it('AC-MOVEIN-003: chủ phòng lập biên bản có nhiều dòng', async () => {
      const prisma = makePrisma();

      await createMoveInReport(prisma, 'lease1', landlord, {
        electricityReading: '1250.00',
        waterReading: '88.00',
        items: [goodItem, damagedItem],
      });

      const create = (prisma.moveInReport.create as jest.Mock).mock
        .calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(create.data.leaseId).toBe('lease1');
      expect(create.data.electricityReading).toBe('1250.00');
      expect(create.data.items).toEqual({
        create: [goodItem, damagedItem],
      });
    });

    it('người thuê không tự lập biên bản được (chủ phòng bàn giao)', async () => {
      const prisma = makePrisma();

      await expect(
        createMoveInReport(prisma, 'lease1', renter, { items: [goodItem] }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('người ngoài không lập được', async () => {
      const prisma = makePrisma();

      await expect(
        createMoveInReport(prisma, 'lease1', outsider, { items: [goodItem] }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('biên bản đã hai bên xác nhận thì KHÔNG sửa được nữa', async () => {
      const prisma = makePrisma({
        moveInReport: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'r1', completedAt: new Date() }),
          create: jest.fn(),
          delete: jest.fn(),
        },
      });

      await expect(
        createMoveInReport(prisma, 'lease1', landlord, { items: [goodItem] }),
      ).rejects.toThrow(/không sửa được nữa/i);
    });

    it('biên bản chưa xác nhận xong thì được lập lại (thay toàn bộ)', async () => {
      const prisma = makePrisma({
        moveInReport: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'r1', completedAt: null }),
          create: jest.fn().mockResolvedValue({ id: 'r2' }),
          delete: jest.fn().mockResolvedValue({}),
        },
      });

      await createMoveInReport(prisma, 'lease1', landlord, {
        items: [goodItem],
      });

      // Bản cũ bị xoá rồi tạo mới — hai bên còn đang thoả thuận
      const deleted = (
        prisma as unknown as { moveInReport: { delete: jest.Mock } }
      ).moveInReport.delete;
      expect(deleted).toHaveBeenCalledWith({
        where: { id: 'r1' },
      });
    });
  });

  describe('confirmMoveInReport', () => {
    function prismaWithReport(overrides: Record<string, unknown> = {}) {
      return makePrisma({
        moveInReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'r1',
            landlordConfirmedAt: null,
            renterConfirmedAt: null,
            completedAt: null,
            lease: { landlordId: 'owner1', renterId: 'renter1' },
            ...overrides,
          }),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'r1', ...data }),
            ),
        },
      });
    }

    it('AC-MOVEIN-004: một bên xác nhận thì CHƯA hoàn tất', async () => {
      const prisma = prismaWithReport();

      const result = (await confirmMoveInReport(
        prisma,
        'r1',
        landlord,
      )) as Record<string, unknown>;

      expect(result.landlordConfirmedAt).toBeInstanceOf(Date);
      expect(result.completedAt).toBeNull();
    });

    // REQ: BR-LEASE-005 (cả hai xác nhận mới thành chứng từ)
    it('AC-MOVEIN-005: cả hai bên xác nhận thì hoàn tất, có completedAt', async () => {
      const prisma = prismaWithReport({
        landlordConfirmedAt: new Date('2026-12-01'),
      });

      const result = (await confirmMoveInReport(
        prisma,
        'r1',
        renter,
      )) as Record<string, unknown>;

      expect(result.completedAt).toBeInstanceOf(Date);
    });

    it('người ngoài không xác nhận được', async () => {
      const prisma = prismaWithReport();

      await expect(
        confirmMoveInReport(prisma, 'r1', outsider),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('assertCanDeductDeposit', () => {
    // REQ: BR-LEASE-005 (không có biên bản đủ hai bên thì không được trừ cọc)
    it('AC-MOVEIN-006: chưa có biên bản thì KHÔNG được trừ cọc', async () => {
      const prisma = makePrisma({
        moveInReport: { findUnique: jest.fn().mockResolvedValue(null) },
      });

      await expect(assertCanDeductDeposit(prisma, 'lease1')).rejects.toThrow(
        /không được trừ cọc/i,
      );
    });

    it('biên bản mới một bên xác nhận thì vẫn KHÔNG được trừ cọc', async () => {
      const prisma = makePrisma({
        moveInReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'r1',
            landlordConfirmedAt: new Date(),
            renterConfirmedAt: null,
          }),
        },
      });

      await expect(
        assertCanDeductDeposit(prisma, 'lease1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('biên bản đủ hai bên xác nhận thì được trừ cọc', async () => {
      const prisma = makePrisma({
        moveInReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'r1',
            landlordConfirmedAt: new Date(),
            renterConfirmedAt: new Date(),
          }),
        },
      });

      await expect(
        assertCanDeductDeposit(prisma, 'lease1'),
      ).resolves.toBeUndefined();
    });
  });
});
