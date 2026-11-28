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

  return prisma.meterReading.upsert({
    where: {
      roomId_kind_period: { roomId, kind: input.kind, period },
    },
    update: {
      previous,
      current,
      unitPrice,
      note: input.note ?? null,
    },
    create: {
      roomId,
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
 * Ai xem được: chủ phòng và người có năng lực kiểm duyệt. Người thuê **không**
 * xem được ở đây vì bản gọn chưa có hợp đồng để biết ai là người thuê phòng.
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
  if (!isOwner && !can(user, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ chủ phòng xem được chỉ số của phòng này');
  }

  const readings = await prisma.meterReading.findMany({
    where: { roomId },
    orderBy: [{ period: 'desc' }, { kind: 'asc' }],
  });

  return readings.map((reading) => ({
    id: reading.id,
    kind: reading.kind,
    period: reading.period,
    previous: reading.previous.toString(),
    current: reading.current.toString(),
    unitPrice: reading.unitPrice.toString(),
    consumption: consumption(reading).toString(),
    charge: usageCharge(reading).toString(),
    note: reading.note,
    createdAt: reading.createdAt,
  }));
}
