import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MoveInItemCondition } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import type { MeterActor } from './lease.invoice';

/**
 * Biên bản nhận phòng (`FR-LEASE-002`).
 *
 * **Vì sao phải chặt:** đây là chứng từ duy nhất để sau này trừ cọc vì hư hỏng
 * (`BR-LEASE-005`). Biên bản lỏng lẻo = hai bên cãi nhau không có căn cứ, và
 * bên yếu thế (thường là người thuê) chịu thiệt.
 *
 * Ba luật chặn:
 * - `BR-LEASE-005`: không có biên bản **đủ hai bên xác nhận** thì không được
 *   dùng làm căn cứ trừ cọc.
 * - `BR-LEASE-009`: mỗi dòng tình trạng **phải có ít nhất một ảnh** — không có
 *   ảnh đối chiếu thì không tính thiệt hại.
 * - Biên bản **khoá sau khi cả hai bên xác nhận**: sửa được sau đó là vô nghĩa.
 */

/** Tình trạng cần ảnh bắt buộc — hư hỏng mà không có ảnh là lời nói suông. */
export const CONDITIONS_REQUIRING_IMAGE: MoveInItemCondition[] = [
  'DAMAGED',
  'MINOR_WEAR',
];

export interface MoveInItemInput {
  area: string;
  condition: MoveInItemCondition;
  imageUrls: string[];
  note?: string;
}

export interface CreateMoveInReportInput {
  electricityReading?: string;
  waterReading?: string;
  note?: string;
  items: MoveInItemInput[];
}

/**
 * Kiểm các dòng biên bản trước khi lưu (`BR-LEASE-009`).
 *
 * Tách thành hàm riêng để test được và để thông điệp lỗi kiểm soát một chỗ.
 */
export function validateMoveInItems(items: MoveInItemInput[]): void {
  if (items.length === 0) {
    throw new BadRequestException(
      'Biên bản phải có ít nhất một khu vực hoặc thiết bị',
    );
  }

  for (const item of items) {
    if (!item.area.trim()) {
      throw new BadRequestException(
        'Mỗi dòng phải ghi rõ khu vực hoặc thiết bị',
      );
    }

    // REQ: BR-LEASE-009 (thiếu ảnh đối chiếu thì không tính thiệt hại)
    if (
      CONDITIONS_REQUIRING_IMAGE.includes(item.condition) &&
      item.imageUrls.length === 0
    ) {
      throw new BadRequestException(
        `Mục "${item.area}" ở tình trạng ${item.condition === 'DAMAGED' ? 'hư hỏng' : 'hao mòn'} ` +
          'phải có ít nhất một ảnh làm bằng chứng (BR-LEASE-009)',
      );
    }
  }

  // Hai dòng cùng tên là dữ liệu rác, khó đối chiếu
  const areas = items.map((item) => item.area.trim().toLowerCase());
  if (new Set(areas).size !== areas.length) {
    throw new BadRequestException(
      'Mỗi khu vực hoặc thiết bị chỉ được liệt kê một lần',
    );
  }
}

/** Biên bản đã đủ hai bên xác nhận chưa (`BR-LEASE-005`). */
export function isReportComplete(report: {
  landlordConfirmedAt: Date | null;
  renterConfirmedAt: Date | null;
}): boolean {
  return (
    report.landlordConfirmedAt !== null && report.renterConfirmedAt !== null
  );
}

/** Lấy hợp đồng và kiểm người dùng là một bên của hợp đồng. */
async function loadLeaseForMoveIn(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  const lease = await prisma.leaseContract.findUnique({
    where: { id: leaseId },
    select: { id: true, landlordId: true, renterId: true },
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
 * Tạo biên bản nhận phòng (`POST /lease/:id/move-in`).
 *
 * Chỉ chủ phòng lập (họ là người bàn giao phòng), nhưng **người thuê phải xác
 * nhận** thì mới thành chứng từ. Biên bản một bên tự lập không có giá trị.
 */
export async function createMoveInReport(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
  input: CreateMoveInReportInput,
) {
  const { isLandlord } = await loadLeaseForMoveIn(prisma, leaseId, actor);

  if (!isLandlord && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ chủ phòng lập biên bản nhận phòng');
  }

  validateMoveInItems(input.items);

  const existing = await prisma.moveInReport.findUnique({
    where: { leaseId },
    select: { id: true, completedAt: true },
  });

  // Đã đủ hai bên xác nhận thì khoá — sửa sau đó là vô hiệu chứng từ
  if (existing?.completedAt) {
    throw new BadRequestException(
      'Biên bản đã được cả hai bên xác nhận, không sửa được nữa',
    );
  }

  // Chưa xác nhận xong thì cho lập lại (thay toàn bộ) — hai bên còn đang thoả thuận
  if (existing) {
    await prisma.moveInReport.delete({ where: { id: existing.id } });
  }

  return prisma.moveInReport.create({
    data: {
      leaseId,
      electricityReading: input.electricityReading
        ? input.electricityReading
        : null,
      waterReading: input.waterReading ? input.waterReading : null,
      note: input.note ?? null,
      items: { create: input.items },
    },
    include: { items: true },
  });
}

/**
 * Một bên xác nhận biên bản (`PUT /move-in/:id/confirm`).
 *
 * `BR-LEASE-005`: chỉ khi **cả hai** xác nhận thì `completedAt` mới có giá trị —
 * lúc đó biên bản thành chứng từ dùng được khi tất toán cọc.
 */
export async function confirmMoveInReport(
  prisma: PrismaService,
  reportId: string,
  actor: MeterActor,
) {
  const report = await prisma.moveInReport.findUnique({
    where: { id: reportId },
    include: {
      lease: { select: { landlordId: true, renterId: true } },
    },
  });
  if (!report) throw new NotFoundException('Move-in report not found');

  const isLandlord = report.lease.landlordId === actor.id;
  const isRenter = report.lease.renterId === actor.id;
  if (!isLandlord && !isRenter) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  const now = new Date();
  const landlordAt = isLandlord
    ? (report.landlordConfirmedAt ?? now)
    : report.landlordConfirmedAt;
  const renterAt = isRenter
    ? (report.renterConfirmedAt ?? now)
    : report.renterConfirmedAt;

  const complete = landlordAt !== null && renterAt !== null;

  return prisma.moveInReport.update({
    where: { id: reportId },
    data: {
      landlordConfirmedAt: landlordAt,
      renterConfirmedAt: renterAt,
      completedAt: complete ? (report.completedAt ?? now) : null,
    },
    include: { items: true },
  });
}

/** Đọc biên bản của một hợp đồng, kèm cờ đã hoàn tất. */
export async function getMoveInReport(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  await loadLeaseForMoveIn(prisma, leaseId, actor);

  const report = await prisma.moveInReport.findUnique({
    where: { leaseId },
    include: { items: true },
  });

  if (!report) {
    return { report: null, complete: false };
  }

  return { report, complete: isReportComplete(report) };
}

/**
 * Cổng dùng khi tất toán cọc (`FR-LEASE-005`).
 *
 * `BR-LEASE-005`: **không** được trừ cọc vì hư hỏng nếu chưa có biên bản đủ hai
 * bên xác nhận. Hàm này là chỗ duy nhất hỏi câu đó, để luật không bị bỏ sót.
 */
export async function assertCanDeductDeposit(
  prisma: PrismaService,
  leaseId: string,
): Promise<void> {
  const report = await prisma.moveInReport.findUnique({
    where: { leaseId },
    select: {
      id: true,
      landlordConfirmedAt: true,
      renterConfirmedAt: true,
    },
  });

  if (!report || !isReportComplete(report)) {
    throw new BadRequestException(
      'Chưa có biên bản nhận phòng được cả hai bên xác nhận — không được trừ cọc vì hư hỏng (BR-LEASE-005)',
    );
  }
}
