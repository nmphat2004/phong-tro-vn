import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LeaseStatus, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';

/** Ai đang xem hợp đồng — dùng để quyết định quyền. */
export interface LeaseActor {
  id?: string;
  role?: string | null;
  capabilities?: string[] | null;
}

/** Đầu vào tạo hợp đồng. Tiền là chuỗi thập phân (`BR-MONEY-002`). */
export interface CreateLeaseInput {
  roomId: string;
  renterId: string;
  startDate: string;
  months: number;
  occupants?: number;
  terms?: string[];
}

/** Ngày 1 của tháng, UTC — hợp đồng tính theo tháng tròn (`BR-LEASE-001`). */
export function addMonths(start: Date, months: number): Date {
  const result = new Date(start.getTime());
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

/**
 * Ngày kết thúc = ngày bắt đầu + `months` tháng, **trừ 1 ngày** — thuê 12
 * tháng từ 01/01 thì hết hạn 31/12, không phải 01/01 năm sau (nếu tính luôn
 * ngày cuối thì thành 12 tháng 1 ngày).
 */
export function leaseEndDate(start: Date, months: number): Date {
  const end = addMonths(start, months);
  end.setUTCDate(end.getUTCDate() - 1);
  return end;
}

/** Số tháng cọc từ tiền cọc và tiền thuê, làm tròn 2 chữ số thập phân. */
export function depositMonths(
  deposit: Prisma.Decimal,
  monthlyRent: Prisma.Decimal,
): number {
  if (monthlyRent.isZero()) return 0;
  return Number(deposit.div(monthlyRent).toDecimalPlaces(2).toString());
}

/**
 * Kiểm luật cọc (`BR-LEASE-001`, `BR-LEASE-002`).
 *
 * - `BR-LEASE-001`: cọc ≥ 0 và **không vượt** tiền thuê các tháng cọc.
 * - `BR-LEASE-002`: mặc định 1 tháng; **trên 2 tháng** phải có ghi chú lý do.
 *   Luật ghi "và chủ dự án xác nhận" — hệ thống không có đường xác nhận riêng,
 *   nên bắt buộc ghi lý do là mức chặn thấp nhất còn làm được; phần xác nhận
 *   người thật vẫn nằm ngoài hệ thống.
 */
export function assertDepositRule(input: {
  deposit: Prisma.Decimal;
  monthlyRent: Prisma.Decimal;
  months: number;
  terms?: string[];
}): void {
  const { deposit, monthlyRent, months, terms } = input;

  if (deposit.isNegative()) {
    throw new BadRequestException('Tiền cọc không được âm (BR-LEASE-001)');
  }

  if (!monthlyRent.isZero() && deposit.greaterThan(monthlyRent.times(months))) {
    throw new BadRequestException(
      'Tiền cọc không được lớn hơn tiền thuê của toàn bộ kỳ hạn (BR-LEASE-001)',
    );
  }

  const cọcTháng = depositMonths(deposit, monthlyRent);
  if (cọcTháng > 2) {
    const hasReason = (terms ?? []).some((term) => term.trim().length >= 10);
    if (!hasReason) {
      throw new BadRequestException(
        'Cọc trên 2 tháng phải ghi lý do trong điều khoản (BR-LEASE-002)',
      );
    }
  }
}

/** Hợp đồng trả ra API: tiền dạng chuỗi, có cờ quyền. */
interface LeaseResponseShape {
  id: string;
  status: LeaseStatus;
  [key: string]: unknown;
}

/** Đổi tiền `Decimal` sang chuỗi để trả API (`BR-MONEY-002`). */
export function toLeaseResponse<T extends Record<string, unknown>>(
  contract: T,
): T {
  const moneyFields = [
    'monthlyRent',
    'deposit',
    'electricityCost',
    'waterCost',
  ] as const;

  const result: Record<string, unknown> = { ...contract };
  for (const field of moneyFields) {
    const value = result[field];
    if (value instanceof Prisma.Decimal) {
      result[field] = value.toFixed(2);
    }
  }
  return result as T;
}

/**
 * Tạo hợp đồng thuê (`FR-LEASE-001`).
 *
 * `BR-LEASE-008`: **mọi số tiền chép từ `Room`**, không lấy từ tham số người
 * dùng — người dùng không gõ lại giá, nên không thể gõ sai hay gõ khác tin.
 */
export async function createLease(
  prisma: PrismaService,
  actor: LeaseActor,
  input: CreateLeaseInput,
) {
  const room = await prisma.room.findUnique({
    where: { id: input.roomId },
    select: {
      id: true,
      ownerId: true,
      price: true,
      deposit: true,
      electricityCost: true,
      waterCost: true,
      waterChargeType: true,
      deletedAt: true,
    },
  });
  if (!room || room.deletedAt) throw new NotFoundException('Room not found');

  const isOwner = room.ownerId === actor.id;
  if (!isOwner && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ chủ phòng được tạo hợp đồng');
  }

  if (input.renterId === room.ownerId) {
    throw new BadRequestException(
      'Không thể tạo hợp đồng cho chủ phòng của chính phòng đó',
    );
  }

  const renter = await prisma.user.findUnique({
    where: { id: input.renterId },
    select: { id: true, isDeleted: true },
  });
  if (!renter || renter.isDeleted) {
    throw new NotFoundException('Renter not found');
  }

  if (!Number.isInteger(input.months) || input.months < 1) {
    throw new BadRequestException('Kỳ hạn phải là số tháng nguyên, ít nhất 1');
  }

  const start = new Date(input.startDate);
  if (Number.isNaN(start.getTime())) {
    throw new BadRequestException('Ngày bắt đầu không hợp lệ');
  }

  assertDepositRule({
    deposit: room.deposit,
    monthlyRent: room.price,
    months: input.months,
    terms: input.terms,
  });

  const contract = await prisma.leaseContract.create({
    data: {
      roomId: room.id,
      landlordId: room.ownerId,
      renterId: input.renterId,
      startDate: start,
      endDate: leaseEndDate(start, input.months),
      months: input.months,
      monthlyRent: room.price,
      deposit: room.deposit,
      electricityCost: room.electricityCost,
      waterCost: room.waterCost,
      waterChargeType: room.waterChargeType,
      occupants: input.occupants ?? 1,
      terms: (input.terms ?? []) as Prisma.InputJsonValue,
    },
  });

  return toLeaseResponse(contract as unknown as Record<string, unknown>);
}

/** Lấy hợp đồng và kiểm quyền xem: chủ phòng, người thuê, hoặc admin. */
export async function findLeaseForActor(
  prisma: PrismaService,
  contractId: string,
  actor: LeaseActor,
) {
  const contract = await prisma.leaseContract.findUnique({
    where: { id: contractId },
    include: {
      room: { select: { id: true, title: true, address: true, area: true } },
      landlord: { select: { id: true, fullName: true, email: true } },
      renter: { select: { id: true, fullName: true, email: true } },
      amendments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!contract) throw new NotFoundException('Lease not found');

  const isParty =
    contract.landlordId === actor.id || contract.renterId === actor.id;
  if (!isParty && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  return contract;
}

/**
 * Một bên xác nhận đã ký (`FR-LEASE-001`).
 *
 * `ADR-019`: đây chỉ là **ghi nhận** hai bên đã ký ngoài đời — nền tảng không
 * giữ tiền, không xác thực chữ ký. `BR-LEASE-004`: khi cả hai bên xác nhận,
 * hợp đồng chuyển `SIGNED` và **không sửa được nữa**.
 */
export async function signLease(
  prisma: PrismaService,
  contractId: string,
  actor: LeaseActor,
) {
  const contract = await prisma.leaseContract.findUnique({
    where: { id: contractId },
    select: {
      id: true,
      status: true,
      landlordId: true,
      renterId: true,
      signedByLandlordAt: true,
      signedByRenterAt: true,
    },
  });
  if (!contract) throw new NotFoundException('Lease not found');

  if (contract.status === 'SIGNED') {
    throw new BadRequestException(
      'Hợp đồng đã ký xong; muốn đổi thì làm phụ lục (BR-LEASE-004)',
    );
  }
  if (contract.status === 'ENDED') {
    throw new BadRequestException('Hợp đồng đã kết thúc');
  }

  const isLandlord = contract.landlordId === actor.id;
  const isRenter = contract.renterId === actor.id;
  if (!isLandlord && !isRenter) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  const now = new Date();
  const landlordAt = isLandlord ? now : (contract.signedByLandlordAt ?? null);
  const renterAt = isRenter ? now : (contract.signedByRenterAt ?? null);
  const bothSigned = landlordAt !== null && renterAt !== null;

  const updated = await prisma.leaseContract.update({
    where: { id: contractId },
    data: {
      signedByLandlordAt: landlordAt,
      signedByRenterAt: renterAt,
      // Chỉ khi đủ hai bên mới coi là đã ký
      status: bothSigned ? 'SIGNED' : 'DRAFT',
      signedAt: bothSigned ? now : null,
    },
  });

  return toLeaseResponse(updated as unknown as Record<string, unknown>);
}

/**
 * Thêm phụ lục cho hợp đồng (`BR-LEASE-004`): hợp đồng gốc giữ nguyên, thay
 * đổi nằm ở phụ lục. Chỉ áp cho hợp đồng **đã ký** — hợp đồng còn nháp thì sửa
 * trực tiếp (hiện chưa mở đường sửa, nên nháp sai thì tạo lại).
 */
export async function addLeaseAmendment(
  prisma: PrismaService,
  contractId: string,
  actor: LeaseActor,
  input: { reason: string; changes: Record<string, unknown> },
) {
  const contract = await prisma.leaseContract.findUnique({
    where: { id: contractId },
    select: { id: true, status: true, landlordId: true },
  });
  if (!contract) throw new NotFoundException('Lease not found');

  if (
    contract.landlordId !== actor.id &&
    !can(actor, CAPABILITIES.ROOM_MODERATE)
  ) {
    throw new ForbiddenException('Chỉ chủ phòng được thêm phụ lục');
  }

  if (!input.reason || input.reason.trim().length < 10) {
    throw new BadRequestException(
      'Lý do phụ lục phải ghi rõ, ít nhất 10 ký tự',
    );
  }

  return prisma.leaseAmendment.create({
    data: {
      contractId,
      reason: input.reason.trim(),
      changes: input.changes as Prisma.InputJsonValue,
    },
  });
}

export type { LeaseResponseShape };
