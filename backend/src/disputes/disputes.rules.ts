import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DisputeCategory, DisputeStatus, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';

/** Hạn xử lý khiếu nại, tính bằng giờ (`BR-TRUST-007`). */
export const SLA_HOURS = 48;

/** Độ dài tối thiểu của kết luận và căn cứ (`BR-TRUST-008`). */
export const MIN_RESOLUTION_LENGTH = 20;

/** Ai đang thao tác — đủ để kiểm quyền theo năng lực (`ADR-011`). */
export interface DisputeActor {
  id?: string;
  role?: string | null;
  capabilities?: string[] | null;
}

export interface OpenDisputeInput {
  roomId?: string;
  againstUserId?: string;
  category: DisputeCategory;
  description: string;
  evidenceUrls?: string[];
}

/**
 * Hạn xử lý = lúc mở + 48 giờ (`BR-TRUST-007`).
 *
 * Tách thành hàm riêng để test được và để chỗ khác dùng cùng một công thức —
 * hai chỗ tự tính là hai chỗ có thể lệch.
 */
export function resolveDueAt(openedAt: Date, hours = SLA_HOURS): Date {
  return new Date(openedAt.getTime() + hours * 60 * 60 * 1000);
}

/** Còn bao nhiêu giờ tới hạn; âm nghĩa là đã quá hạn. */
export function hoursUntilDue(dueAt: Date, now: Date = new Date()): number {
  const diffMs = dueAt.getTime() - now.getTime();
  return Math.round((diffMs / (60 * 60 * 1000)) * 10) / 10;
}

/**
 * Trạng thái còn mở (chưa đóng) — quá hạn chỉ tính trên các trạng thái này.
 *
 * `BR-TRUST-007`: quá hạn **không** tự đóng. Đã đóng rồi thì thôi không tính
 * quá hạn nữa, dù đóng muộn.
 */
export function isOpenStatus(status: DisputeStatus): boolean {
  return status === 'OPEN' || status === 'IN_REVIEW';
}

/** Cờ quá hạn để admin thấy việc cần xử lý trước. */
export function overdueInfo(
  dispute: { status: DisputeStatus; dueAt: Date },
  now: Date = new Date(),
): { overdue: boolean; hoursUntilDue: number } {
  const hours = hoursUntilDue(dispute.dueAt, now);
  return {
    overdue: isOpenStatus(dispute.status) && hours < 0,
    hoursUntilDue: hours,
  };
}

/**
 * Mở khiếu nại (`FR-TRUST-001`).
 *
 * `BR-TRUST-007`: gán hạn 48 giờ ngay lúc mở, không chờ admin nhận việc — cam
 * kết thời gian là với người dùng, không phải với nội bộ.
 * `BR-TRUST-009`: dòng nhật ký đầu tiên (`null → OPEN`) ghi luôn, để nhật ký
 * luôn đầy đủ từ đầu.
 */
export async function openDispute(
  prisma: PrismaService,
  actor: DisputeActor,
  input: OpenDisputeInput,
) {
  if (!actor.id) {
    throw new ForbiddenException('Phải đăng nhập mới mở được khiếu nại');
  }

  if (!input.evidenceUrls || input.evidenceUrls.length === 0) {
    throw new BadRequestException(
      'Khiếu nại phải kèm ít nhất một bằng chứng (ảnh hoặc tài liệu)',
    );
  }

  if (input.againstUserId === actor.id) {
    throw new BadRequestException('Không thể tự khiếu nại chính mình');
  }

  if (input.roomId) {
    const room = await prisma.room.findUnique({
      where: { id: input.roomId },
      select: { id: true, ownerId: true },
    });
    if (!room) throw new NotFoundException('Room not found');
  }

  const now = new Date();

  return prisma.dispute.create({
    data: {
      roomId: input.roomId ?? null,
      openedById: actor.id,
      againstUserId: input.againstUserId ?? null,
      category: input.category,
      description: input.description,
      evidenceUrls: input.evidenceUrls,
      status: 'OPEN',
      dueAt: resolveDueAt(now),
      events: {
        create: {
          actorId: actor.id,
          fromStatus: null,
          toStatus: 'OPEN',
          note: 'Mở khiếu nại',
        },
      },
    },
    include: { events: { orderBy: { createdAt: 'desc' } } },
  });
}

/** Khiếu nại của tôi: mình mở hoặc mình bị khiếu nại. */
export async function listMyDisputes(
  prisma: PrismaService,
  actor: DisputeActor,
) {
  if (!actor.id) throw new ForbiddenException('Phải đăng nhập');

  const disputes = await prisma.dispute.findMany({
    where: {
      OR: [{ openedById: actor.id }, { againstUserId: actor.id }],
    },
    include: {
      room: { select: { id: true, title: true } },
      events: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
    orderBy: { createdAt: 'desc' },
  });

  return disputes.map((dispute) => ({
    ...dispute,
    ...overdueInfo(dispute),
  }));
}

/**
 * Hàng chờ của admin (`SCR-ADMIN-06`).
 *
 * `BR-TRUST-007`: quá hạn xếp lên đầu để không bị bỏ quên — cam kết 48 giờ mà
 * không ai thấy việc trễ thì cam kết vô nghĩa.
 *
 * **Phân trang ở tầng CSDL, không lọc rồi cắt trong bộ nhớ.** Trước đây hàm này
 * lấy **toàn bộ** khiếu nại rồi mới lọc/sắp xếp; bảng khiếu nại không tự xoá
 * (`BR-TRUST-009`) nên nó chỉ phình ra, và mỗi lần mở trang admin là một lần tải
 * cả bảng.
 *
 * Điều kiện "quá hạn" (`status` còn mở **và** `dueAt < now`) diễn đạt được bằng
 * CSDL nên lọc và đếm đều làm ở đó; `overdueInfo()` vẫn tính lại trên từng dòng
 * để trả `hoursUntilDue` cho web.
 */
export async function listAdminDisputes(
  prisma: PrismaService,
  actor: DisputeActor,
  filter: {
    status?: DisputeStatus;
    onlyOverdue?: boolean;
    page?: number;
    limit?: number;
  } = {},
) {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin xem được hàng chờ khiếu nại');
  }

  const page = Math.max(1, filter.page ?? 1);
  const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
  const now = new Date();

  // "Quá hạn" = còn mở và đã qua hạn. Biểu diễn được bằng CSDL nên lọc được
  // trước khi phân trang — nếu lọc trong bộ nhớ thì số dòng mỗi trang sẽ sai.
  const overdueWhere: Prisma.DisputeWhereInput = {
    status: { in: ['OPEN', 'IN_REVIEW'] },
    dueAt: { lt: now },
  };

  const where: Prisma.DisputeWhereInput = filter.onlyOverdue
    ? overdueWhere
    : filter.status
      ? { status: filter.status }
      : {};

  const [total, disputes] = await Promise.all([
    prisma.dispute.count({ where }),
    prisma.dispute.findMany({
      where,
      include: {
        room: { select: { id: true, title: true } },
        openedBy: { select: { id: true, fullName: true, email: true } },
        against: { select: { id: true, fullName: true, email: true } },
        events: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
      // Quá hạn trước (hạn cũ nhất lên đầu), rồi tới hạn gần nhất
      orderBy: { dueAt: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    data: disputes.map((dispute) => ({
      ...dispute,
      ...overdueInfo(dispute, now),
    })),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Admin nhận xử lý (`IN_REVIEW`).
 *
 * Ghi nhật ký `BR-TRUST-009`. Không đổi `dueAt`: nhận việc muộn không được gia
 * hạn cam kết đã hứa với người dùng.
 */
export async function startReview(
  prisma: PrismaService,
  disputeId: string,
  actor: DisputeActor,
) {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin nhận xử lý khiếu nại');
  }

  const dispute = await prisma.dispute.findUnique({
    where: { id: disputeId },
    select: { id: true, status: true },
  });
  if (!dispute) throw new NotFoundException('Dispute not found');

  if (!isOpenStatus(dispute.status)) {
    throw new BadRequestException('Khiếu nại này đã đóng');
  }

  return prisma.dispute.update({
    where: { id: disputeId },
    data: {
      status: 'IN_REVIEW',
      events: {
        create: {
          actorId: actor.id ?? '',
          fromStatus: dispute.status,
          toStatus: 'IN_REVIEW',
          note: 'Admin nhận xử lý',
        },
      },
    },
    include: { events: { orderBy: { createdAt: 'desc' } } },
  });
}

/**
 * Đóng khiếu nại bằng kết luận (`BR-TRUST-008`).
 *
 * Kết luận **và** căn cứ đều bắt buộc, mỗi thứ đủ dài — kết luận "không đồng ý"
 * không có căn cứ là thứ làm người khiếu nại mất niềm tin hoàn toàn.
 */
export async function resolveDispute(
  prisma: PrismaService,
  disputeId: string,
  actor: DisputeActor,
  input: {
    outcome: 'RESOLVED' | 'DISMISSED';
    resolution: string;
    basis: string;
  },
) {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin đóng được khiếu nại');
  }

  const dispute = await prisma.dispute.findUnique({
    where: { id: disputeId },
    select: { id: true, status: true },
  });
  if (!dispute) throw new NotFoundException('Dispute not found');

  if (!isOpenStatus(dispute.status)) {
    throw new BadRequestException('Khiếu nại này đã đóng');
  }

  const resolution = input.resolution?.trim() ?? '';
  const basis = input.basis?.trim() ?? '';

  if (resolution.length < MIN_RESOLUTION_LENGTH) {
    throw new BadRequestException(
      `Kết luận phải ghi rõ, ít nhất ${MIN_RESOLUTION_LENGTH} ký tự (BR-TRUST-008)`,
    );
  }
  if (basis.length < MIN_RESOLUTION_LENGTH) {
    throw new BadRequestException(
      `Căn cứ kết luận phải ghi rõ, ít nhất ${MIN_RESOLUTION_LENGTH} ký tự (BR-TRUST-008)`,
    );
  }

  const now = new Date();

  return prisma.dispute.update({
    where: { id: disputeId },
    data: {
      status: input.outcome,
      resolution,
      resolutionBasis: basis,
      resolvedById: actor.id ?? null,
      resolvedAt: now,
      events: {
        create: {
          actorId: actor.id ?? '',
          fromStatus: dispute.status,
          toStatus: input.outcome,
          note: resolution,
        },
      },
    },
    include: { events: { orderBy: { createdAt: 'desc' } } },
  });
}
