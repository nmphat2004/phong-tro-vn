import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  ALLOWED_TRANSITIONS,
  URGENT_RESPONSE_HOURS,
  changeTicketStatus,
  dueAtFor,
  isTicketOverdue,
  isValidTransition,
  openTicket,
} from './lease.ticket';

/**
 * FR-LEASE-004: phiếu sửa chữa.
 *
 * Bài toán: người thuê nhắn chat "hỏng máy lạnh", chủ trả lời qua loa, không ai
 * nhớ, không có hạn — nên không ai chịu trách nhiệm.
 *
 * Ba luật: `BR-LEASE-012` (khẩn → hạn 24 giờ), `BR-LEASE-011` (mọi đổi trạng
 * thái có nhật ký), và chuyển trạng thái không được nhảy cóc.
 */
describe('lease.ticket (FR-LEASE-004)', () => {
  const landlord = { id: 'owner1', role: 'LANDLORD' };
  const renter = { id: 'renter1', role: 'RENTER' };
  const outsider = { id: 'nguoi-la', role: 'RENTER' };

  const lease = {
    id: 'lease1',
    landlordId: 'owner1',
    renterId: 'renter1',
    status: 'SIGNED',
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      leaseContract: { findUnique: jest.fn().mockResolvedValue(lease) },
      maintenanceTicket: {
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 't1', ...data }),
          ),
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ id: 't1', ...data }),
          ),
      },
      ...overrides,
    } as unknown as PrismaService;
  }

  const validInput = {
    title: 'Máy lạnh không lạnh',
    description: 'Máy chạy nhưng không ra hơi lạnh từ hôm qua.',
    severity: 'URGENT' as const,
  };

  describe('dueAtFor', () => {
    // REQ: BR-LEASE-012 (khẩn mới có hạn 24 giờ)
    it('AC-TICKET-001: sự cố URGENT có hạn đúng 24 giờ', () => {
      const reported = new Date('2026-12-01T08:00:00.000Z');
      const due = dueAtFor('URGENT', reported);

      expect(due?.toISOString()).toBe('2026-12-02T08:00:00.000Z');
      expect(URGENT_RESPONSE_HOURS).toBe(24);
    });

    it('sự cố thường và thấp KHÔNG có hạn', () => {
      expect(dueAtFor('NORMAL')).toBeNull();
      expect(dueAtFor('LOW')).toBeNull();
    });
  });

  describe('chuyển trạng thái', () => {
    it('AC-TICKET-002: OPEN → ACKED hợp lệ', () => {
      expect(isValidTransition('OPEN', 'ACKED')).toBe(true);
    });

    // Nhảy cóc là cách để "không ai biết ai đang làm gì"
    it('AC-TICKET-003: OPEN → DONE bị chặn (không nhảy cóc)', () => {
      expect(isValidTransition('OPEN', 'DONE')).toBe(false);
    });

    it('không chuyển sang chính nó', () => {
      expect(isValidTransition('OPEN', 'OPEN')).toBe(false);
    });

    it('từ DONE chỉ còn mở tranh chấp được', () => {
      expect(ALLOWED_TRANSITIONS.DONE).toEqual(['DISPUTED']);
    });

    it('từ DISPUTED quay lại làm tiếp hoặc đóng được', () => {
      expect(isValidTransition('DISPUTED', 'IN_PROGRESS')).toBe(true);
      expect(isValidTransition('DISPUTED', 'DONE')).toBe(true);
    });
  });

  describe('isTicketOverdue', () => {
    it('AC-TICKET-004: quá hạn khi còn mở và đã qua dueAt', () => {
      const result = isTicketOverdue(
        { status: 'OPEN', dueAt: new Date('2026-12-01T00:00:00.000Z') },
        new Date('2026-12-02T12:00:00.000Z'),
      );

      expect(result.overdue).toBe(true);
      expect(result.overdueHours).toBe(36);
    });

    it('chưa tới hạn thì không tính quá hạn', () => {
      const result = isTicketOverdue(
        { status: 'OPEN', dueAt: new Date('2026-12-05T00:00:00.000Z') },
        new Date('2026-12-01T00:00:00.000Z'),
      );

      expect(result.overdue).toBe(false);
    });

    it('phiếu không có dueAt (sự cố thường) thì không bao giờ quá hạn', () => {
      expect(
        isTicketOverdue({
          status: 'OPEN',
          dueAt: null,
        }).overdue,
      ).toBe(false);
    });

    it('phiếu đã DONE thì không tính quá hạn dù trễ', () => {
      const result = isTicketOverdue(
        { status: 'DONE', dueAt: new Date('2026-12-01T00:00:00.000Z') },
        new Date('2026-12-10T00:00:00.000Z'),
      );

      expect(result.overdue).toBe(false);
    });
  });

  describe('openTicket', () => {
    it('AC-TICKET-005: người thuê mở phiếu khẩn, có hạn và nhật ký đầu', async () => {
      const prisma = makePrisma();

      await openTicket(prisma, 'lease1', renter, validInput);

      const create = (prisma.maintenanceTicket.create as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(create.data.status).toBe('OPEN');
      expect(create.data.severity).toBe('URGENT');
      expect(create.data.dueAt).toBeInstanceOf(Date);
      expect(create.data.events).toEqual({
        create: expect.objectContaining({
          actorId: 'renter1',
          fromStatus: null,
          toStatus: 'OPEN',
        }) as unknown,
      });
    });

    it('sự cố thường thì không có hạn', async () => {
      const prisma = makePrisma();

      await openTicket(prisma, 'lease1', renter, {
        ...validInput,
        severity: 'NORMAL',
      });

      const create = (prisma.maintenanceTicket.create as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(create.data.dueAt).toBeNull();
    });

    // Chủ tự mở phiếu cho mình thì hạn phản hồi thành trò tự chấm điểm
    it('AC-TICKET-006: chủ phòng KHÔNG tự mở phiếu được', async () => {
      const prisma = makePrisma();

      await expect(
        openTicket(prisma, 'lease1', landlord, validInput),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('người ngoài không mở được', async () => {
      const prisma = makePrisma();

      await expect(
        openTicket(prisma, 'lease1', outsider, validInput),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('hợp đồng đã kết thúc thì không mở phiếu mới', async () => {
      const prisma = makePrisma({
        leaseContract: {
          findUnique: jest.fn().mockResolvedValue({
            ...lease,
            status: 'ENDED',
          }),
        },
      });

      await expect(
        openTicket(prisma, 'lease1', renter, validInput),
      ).rejects.toThrow(/đã kết thúc/i);
    });
  });

  describe('changeTicketStatus', () => {
    function prismaWithTicket(status: string) {
      return makePrisma({
        maintenanceTicket: {
          findUnique: jest.fn().mockResolvedValue({
            id: 't1',
            status,
            resolvedAt: null,
            scheduledFor: null,
            lease: { landlordId: 'owner1', renterId: 'renter1' },
          }),
          update: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 't1', ...data }),
            ),
        },
      });
    }

    it('AC-TICKET-007: chủ phòng nhận việc, có nhật ký', async () => {
      const prisma = prismaWithTicket('OPEN');

      await changeTicketStatus(prisma, 't1', landlord, { status: 'ACKED' });

      const update = (prisma.maintenanceTicket.update as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(update.data.status).toBe('ACKED');
      expect(update.data.events).toEqual({
        create: expect.objectContaining({
          fromStatus: 'OPEN',
          toStatus: 'ACKED',
        }) as unknown,
      });
    });

    it('AC-TICKET-008: đánh dấu DONE thì ghi resolvedAt', async () => {
      const prisma = prismaWithTicket('IN_PROGRESS');

      await changeTicketStatus(prisma, 't1', landlord, { status: 'DONE' });

      const update = (prisma.maintenanceTicket.update as jest.Mock).mock
        .calls[0][0] as { data: Record<string, unknown> };
      expect(update.data.resolvedAt).toBeInstanceOf(Date);
    });

    // Người thuê không tự đánh dấu đã sửa xong
    it('AC-TICKET-009: người thuê không tự đánh dấu DONE được', async () => {
      const prisma = prismaWithTicket('IN_PROGRESS');

      await expect(
        changeTicketStatus(prisma, 't1', renter, { status: 'DONE' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('người thuê mở tranh chấp được', async () => {
      const prisma = prismaWithTicket('IN_PROGRESS');

      await expect(
        changeTicketStatus(prisma, 't1', renter, { status: 'DISPUTED' }),
      ).resolves.toBeDefined();
    });

    it('chuyển trạng thái không hợp lệ bị chặn', async () => {
      const prisma = prismaWithTicket('OPEN');

      await expect(
        changeTicketStatus(prisma, 't1', landlord, { status: 'DONE' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('người ngoài không đổi được', async () => {
      const prisma = prismaWithTicket('OPEN');

      await expect(
        changeTicketStatus(prisma, 't1', outsider, { status: 'ACKED' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
