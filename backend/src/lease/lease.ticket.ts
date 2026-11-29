import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TicketSeverity, TicketStatus } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import type { MeterActor } from './lease.invoice';

/**
 * Phiếu sửa chữa (`FR-LEASE-004`).
 *
 * **Bài toán thật:** người thuê nhắn chat "hỏng máy lạnh", chủ trả lời qua loa,
 * không ai nhớ, không có hạn — nên không ai chịu trách nhiệm. Phiếu ở đây có
 * trạng thái, có hạn, và có lịch sử ai làm gì.
 *
 * `BR-LEASE-011`: mọi đổi trạng thái ghi `TicketEvent`; **không xoá** phiếu.
 * `BR-LEASE-012`: sự cố khẩn (điện, nước, khoá) có hạn phản hồi **24 giờ**.
 */

/** Hạn phản hồi với sự cố khẩn, tính bằng giờ (`BR-LEASE-012`). */
export const URGENT_RESPONSE_HOURS = 24;

/** Trạng thái coi là còn mở — quá hạn chỉ tính trên các trạng thái này. */
export const OPEN_TICKET_STATUSES: TicketStatus[] = [
  'OPEN',
  'ACKED',
  'IN_PROGRESS',
];

/**
 * Chuyển trạng thái hợp lệ.
 *
 * Đóng dải để không ai nhảy cóc từ `OPEN` sang `DONE` mà bỏ qua bước nhận việc —
 * bỏ qua bước nhận là cách để "không ai biết ai đang làm gì".
 */
export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['ACKED', 'DISPUTED'],
  ACKED: ['IN_PROGRESS', 'DONE', 'DISPUTED'],
  IN_PROGRESS: ['DONE', 'DISPUTED'],
  DONE: ['DISPUTED'],
  DISPUTED: ['IN_PROGRESS', 'DONE'],
};

/** Hạn phản hồi theo mức độ (`BR-LEASE-012`). */
export function dueAtFor(
  severity: TicketSeverity,
  reportedAt: Date = new Date(),
): Date | null {
  if (severity !== 'URGENT') return null;
  return new Date(
    reportedAt.getTime() + URGENT_RESPONSE_HOURS * 60 * 60 * 1000,
  );
}

/** Trạng thái mới có hợp lệ từ trạng thái hiện tại không. */
export function isValidTransition(
  from: TicketStatus,
  to: TicketStatus,
): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Phiếu có đang quá hạn phản hồi không (`BR-LEASE-012`). */
export function isTicketOverdue(
  ticket: { status: TicketStatus; dueAt: Date | null },
  now: Date = new Date(),
): { overdue: boolean; overdueHours: number } {
  if (!ticket.dueAt || !OPEN_TICKET_STATUSES.includes(ticket.status)) {
    return { overdue: false, overdueHours: 0 };
  }
  const diffMs = now.getTime() - ticket.dueAt.getTime();
  if (diffMs <= 0) return { overdue: false, overdueHours: 0 };

  return {
    overdue: true,
    overdueHours: Math.round((diffMs / (60 * 60 * 1000)) * 10) / 10,
  };
}

export interface CreateTicketInput {
  title: string;
  description: string;
  severity: TicketSeverity;
  imageUrls?: string[];
}

async function loadLease(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  const lease = await prisma.leaseContract.findUnique({
    where: { id: leaseId },
    select: { id: true, landlordId: true, renterId: true, status: true },
  });
  if (!lease) throw new NotFoundException('Lease not found');

  const isLandlord = lease.landlordId === actor.id;
  const isRenter = lease.renterId === actor.id;
  if (!isLandlord && !isRenter && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  return { lease, isLandlord, isRenter };
}

/**
 * Người thuê mở phiếu (`POST /lease/:id/tickets`).
 *
 * Chỉ người thuê mở (họ là người ở trong phòng và gặp sự cố), chủ phòng không
 * tự mở phiếu cho chính mình — làm vậy thì hạn phản hồi thành trò tự chấm điểm.
 */
export async function openTicket(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
  input: CreateTicketInput,
) {
  const { lease, isRenter } = await loadLease(prisma, leaseId, actor);

  if (!isRenter && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ người thuê mở phiếu sửa chữa');
  }

  // Hợp đồng đã kết thúc thì không mở phiếu mới được
  if (lease.status === 'ENDED') {
    throw new BadRequestException('Hợp đồng đã kết thúc, không mở phiếu được');
  }

  const now = new Date();

  return prisma.maintenanceTicket.create({
    data: {
      leaseId,
      openedById: actor.id ?? '',
      title: input.title.trim(),
      description: input.description.trim(),
      imageUrls: input.imageUrls ?? [],
      severity: input.severity,
      status: 'OPEN',
      // REQ: BR-LEASE-012 (chỉ sự cố khẩn mới có hạn 24 giờ)
      dueAt: dueAtFor(input.severity, now),
      events: {
        create: {
          actorId: actor.id ?? '',
          fromStatus: null,
          toStatus: 'OPEN',
          note: 'Mở phiếu',
        },
      },
    },
    include: { events: { orderBy: { createdAt: 'desc' } } },
  });
}

/**
 * Đổi trạng thái phiếu (`PUT /tickets/:id/status`).
 *
 * `BR-LEASE-011`: ghi một dòng `TicketEvent` cho mọi lần đổi — kể cả khi admin
 * đổi, để lịch sử luôn đầy đủ ai làm gì.
 */
export async function changeTicketStatus(
  prisma: PrismaService,
  ticketId: string,
  actor: MeterActor,
  input: { status: TicketStatus; note?: string; scheduledFor?: string },
) {
  const ticket = await prisma.maintenanceTicket.findUnique({
    where: { id: ticketId },
    include: { lease: { select: { landlordId: true, renterId: true } } },
  });
  if (!ticket) throw new NotFoundException('Ticket not found');

  const isLandlord = ticket.lease.landlordId === actor.id;
  const isRenter = ticket.lease.renterId === actor.id;
  const canModerate = can(actor, CAPABILITIES.ROOM_MODERATE);
  if (!isLandlord && !isRenter && !canModerate) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  // `ACKED`/`IN_PROGRESS`/`DONE` là việc của chủ phòng; người thuê chỉ xác nhận
  // hoặc mở tranh chấp, không tự đánh dấu đã sửa xong
  if (
    !isLandlord &&
    !canModerate &&
    (input.status === 'ACKED' ||
      input.status === 'IN_PROGRESS' ||
      input.status === 'DONE')
  ) {
    throw new ForbiddenException(
      'Chỉ chủ phòng được nhận việc và đánh dấu đã sửa xong',
    );
  }

  if (!isValidTransition(ticket.status, input.status)) {
    throw new BadRequestException(
      `Không chuyển được từ ${ticket.status} sang ${input.status} ` +
        `(cho phép: ${ALLOWED_TRANSITIONS[ticket.status].join(', ')})`,
    );
  }

  const now = new Date();

  return prisma.maintenanceTicket.update({
    where: { id: ticketId },
    data: {
      status: input.status,
      resolvedAt: input.status === 'DONE' ? now : ticket.resolvedAt,
      scheduledFor: input.scheduledFor
        ? new Date(input.scheduledFor)
        : ticket.scheduledFor,
      // REQ: BR-LEASE-011 (ghi ai, khi nào, từ đâu sang đâu)
      events: {
        create: {
          actorId: actor.id ?? '',
          fromStatus: ticket.status,
          toStatus: input.status,
          note: input.note ?? null,
        },
      },
    },
    include: { events: { orderBy: { createdAt: 'desc' } } },
  });
}

/** Danh sách phiếu của một hợp đồng, mới nhất trước, kèm cờ quá hạn. */
export async function listTickets(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  await loadLease(prisma, leaseId, actor);

  const tickets = await prisma.maintenanceTicket.findMany({
    where: { leaseId },
    include: { events: { orderBy: { createdAt: 'desc' }, take: 5 } },
    orderBy: { createdAt: 'desc' },
  });

  return tickets.map((ticket) => ({
    ...ticket,
    ...isTicketOverdue(ticket),
  }));
}

/**
 * Hàng chờ của chủ phòng (`SCR-DASH-02`).
 *
 * `BR-LEASE-012`: phiếu quá hạn xếp lên đầu — hạn 24 giờ mà không ai thấy việc
 * trễ thì hạn vô nghĩa.
 */
export async function listLandlordTickets(
  prisma: PrismaService,
  actor: MeterActor,
) {
  if (!actor.id) throw new ForbiddenException('Phải đăng nhập');

  const tickets = await prisma.maintenanceTicket.findMany({
    where: {
      lease: { landlordId: actor.id },
      status: { in: OPEN_TICKET_STATUSES },
    },
    include: {
      lease: {
        select: {
          id: true,
          room: { select: { id: true, title: true } },
          renter: { select: { id: true, fullName: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const withOverdue = tickets.map((ticket) => ({
    ...ticket,
    ...isTicketOverdue(ticket),
  }));

  return withOverdue.sort((a, b) => Number(b.overdue) - Number(a.overdue));
}

/**
 * Đếm phiếu quá hạn của một chủ phòng.
 *
 * Dùng cho điểm uy tín (`FR-TRUST-003`): `BR-LEASE-012` nói quá hạn phải được
 * ghi nhận. Hiện là hàm đọc riêng, **chưa** nối vào công thức điểm.
 */
export async function countOverdueTickets(
  prisma: PrismaService,
  landlordId: string,
): Promise<number> {
  const tickets = await prisma.maintenanceTicket.findMany({
    where: {
      lease: { landlordId },
      status: { in: OPEN_TICKET_STATUSES },
      dueAt: { not: null, lt: new Date() },
    },
    select: { status: true, dueAt: true },
  });

  return tickets.filter((ticket) => isTicketOverdue(ticket).overdue).length;
}

export type { Prisma };
