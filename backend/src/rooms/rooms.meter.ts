import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MeterKind, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';

/** Một tháng được biểu diễn bằng ngày 1 của tháng đó (UTC). */
export function monthStart(input: string | Date): Date {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Tháng không hợp lệ (cần dạng YYYY-MM)');
  }
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0),
  );
}

/** Tiêu thụ = chỉ số mới − chỉ số cũ, tính trên `Decimal` để không sai số. */
export function consumption(readings: {
  previous: Prisma.Decimal;
  current: Prisma.Decimal;
}): Prisma.Decimal {
  return readings.current.minus(readings.previous);
}

/** Tiền = tiêu thụ × đơn giá (`BR-MONEY-004`, `BR-MONEY-006`). */
export function usageCharge(readings: {
  previous: Prisma.Decimal;
  current: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
}): Prisma.Decimal {
  return consumption(readings).times(readings.unitPrice);
}

export interface CreateMeterReadingInput {
  kind: MeterKind;
  period: string;
  previous: string;
  current: string;
  unitPrice: string;
  note?: string;
  /** Gắn chỉ số vào một hợp đồng thuê (`FR-LEASE-003` đầy đủ). */
  leaseId?: string;
}

/**
 * Chủ phòng ghi chỉ số công tơ của phòng mình theo tháng
 * (`FR-LEASE-003` bản gọn).
 *
 * `BR-LEASE-010`: chỉ số mới phải ≥ chỉ số cũ — chặn ở đây để trả lỗi tiếng
 * Việt, và CSDL cũng có `CHECK` nên không đường ghi nào lọt.
 *
 * `BR-MONEY-004`: đơn giá chép lại vào dòng ghi, nên đổi đơn giá sau này không
 * làm sai hoá đơn cũ.
 */
export async function recordMeterReading(
  prisma: PrismaService,
  roomId: string,
  user: { id?: string; role?: string | null; capabilities?: string[] | null },
  input: CreateMeterReadingInput,
) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, ownerId: true, deletedAt: true },
  });
  if (!room || room.deletedAt) throw new NotFoundException('Room not found');

  const isOwner = room.ownerId === user.id;
  const canModerate = can(user, CAPABILITIES.ROOM_MODERATE);
  if (!isOwner && !canModerate) {
    throw new ForbiddenException('Chỉ chủ phòng được ghi chỉ số');
  }

  const previous = new Prisma.Decimal(input.previous);
  const current = new Prisma.Decimal(input.current);
  const unitPrice = new Prisma.Decimal(input.unitPrice);

  if (current.lessThan(previous)) {
    throw new BadRequestException(
      'Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ. Vui lòng kiểm tra lại công tơ.',
    );
  }
  if (previous.isNegative() || unitPrice.isNegative()) {
    throw new BadRequestException('Chỉ số và đơn giá không được âm');
  }

  const period = monthStart(input.period);

  // FR-LEASE-003: nếu gắn hợp đồng thì hợp đồng phải thuộc đúng phòng này và
  // đúng chủ phòng đang ghi — tránh gắn nhầm sang kỳ thuê của người khác.
  if (input.leaseId) {
    const lease = await prisma.leaseContract.findUnique({
      where: { id: input.leaseId },
      select: { id: true, roomId: true, landlordId: true },
    });
    if (!lease) throw new NotFoundException('Lease not found');
    if (lease.roomId !== roomId) {
      throw new BadRequestException('Hợp đồng không thuộc phòng này');
    }
    if (lease.landlordId !== room.ownerId) {
      throw new BadRequestException('Hợp đồng không thuộc chủ phòng này');
    }
  }

  return prisma.meterReading.upsert({
    where: {
      roomId_kind_period: { roomId, kind: input.kind, period },
    },
    update: {
      previous,
      current,
      unitPrice,
      note: input.note ?? null,
      leaseId: input.leaseId ?? null,
    },
    create: {
      roomId,
      leaseId: input.leaseId ?? null,
      kind: input.kind,
      period,
      previous,
      current,
      unitPrice,
      note: input.note ?? null,
    },
  });
}

/**
 * Danh sách chỉ số đã ghi của một phòng, kèm tiêu thụ và thành tiền.
 *
 * Ai xem được: chủ phòng, người có năng lực kiểm duyệt, và **người thuê đang có
 * hợp đồng** với phòng này trên chỉ số của đúng hợp đồng đó (`FR-LEASE-003`).
 * Người thuê cũ đã hết hợp đồng không xem được chỉ số của kỳ thuê cũ, vì mỗi kỳ
 * là một hợp đồng riêng.
 */
export async function listMeterReadings(
  prisma: PrismaService,
  roomId: string,
  user: { id?: string; role?: string | null; capabilities?: string[] | null },
) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, ownerId: true, deletedAt: true },
  });
  if (!room || room.deletedAt) throw new NotFoundException('Room not found');

  const isOwner = room.ownerId === user.id;
  const canModerate = can(user, CAPABILITIES.ROOM_MODERATE);

  // Người thuê: lấy các hợp đồng của chính họ với phòng này
  const myLeases =
    isOwner || canModerate
      ? []
      : await prisma.leaseContract.findMany({
          where: { roomId, renterId: user.id ?? '' },
          select: { id: true },
        });

  if (!isOwner && !canModerate && myLeases.length === 0) {
    throw new ForbiddenException(
      'Chỉ chủ phòng hoặc người thuê của phòng này xem được chỉ số',
    );
  }

  // Người thuê chỉ thấy chỉ số gắn hợp đồng của mình; chủ phòng thấy tất cả
  const myLeaseIds = myLeases.map((lease) => lease.id);
  const where =
    isOwner || canModerate
      ? { roomId }
      : { roomId, leaseId: { in: myLeaseIds } };

  const readings = await prisma.meterReading.findMany({
    where,
    orderBy: [{ period: 'desc' }, { kind: 'asc' }],
  });

  return readings.map((reading) => ({
    id: reading.id,
    kind: reading.kind,
    period: reading.period,
    leaseId: reading.leaseId,
    previous: reading.previous.toString(),
    current: reading.current.toString(),
    unitPrice: reading.unitPrice.toString(),
    consumption: consumption(reading).toString(),
    charge: usageCharge(reading).toString(),
    note: reading.note,
    createdAt: reading.createdAt,
  }));
}
