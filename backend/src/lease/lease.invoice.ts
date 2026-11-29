import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';

/** Ai đang thao tác — đủ để kiểm quyền theo năng lực (`ADR-011`). */
export interface MeterActor {
  id?: string;
  role?: string | null;
  capabilities?: string[] | null;
}

/** Ngày 1 của tháng theo UTC; nhận `YYYY-MM` hoặc ngày đầy đủ. */
export function monthStart(input: string | Date): Date {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Tháng không hợp lệ (cần dạng YYYY-MM)');
  }
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0),
  );
}

/**
 * Hoá đơn điện nước theo tháng của một hợp đồng (`FR-LEASE-003`).
 *
 * `ADR-019`: hệ thống **không chuyển và không giữ tiền** — hai mốc xác nhận chỉ
 * ghi nhận hai bên đã đối chiếu số tiền. Không có cổng thanh toán nào ở đây.
 *
 * Tiền tính từ `meter_readings` của đúng hợp đồng và đúng tháng, dùng `unitPrice`
 * đã chép lúc ghi chỉ số (`BR-MONEY-004`) và `Decimal` để không sai số
 * (`BR-MONEY-006`).
 */

/** Phần chênh lệch của một loại đồng hồ trong tháng. */
export interface InvoiceLine {
  kind: 'ELECTRICITY' | 'WATER';
  consumption: string;
  unitPrice: string;
  amount: string;
}

export interface InvoiceTotals {
  electricityAmount: string;
  waterAmount: string;
  totalAmount: string;
  lines: InvoiceLine[];
}

/**
 * Cộng tiền của các lần ghi chỉ số trong một tháng.
 *
 * Trả cả dòng chi tiết để người thuê thấy được từng khoản, không chỉ tổng — nếu
 * chỉ có tổng thì không đối chiếu được với công tơ.
 */
export function sumInvoice(
  readings: {
    kind: 'ELECTRICITY' | 'WATER';
    previous: Prisma.Decimal;
    current: Prisma.Decimal;
    unitPrice: Prisma.Decimal;
  }[],
): InvoiceTotals {
  let electricity = new Prisma.Decimal(0);
  let water = new Prisma.Decimal(0);
  const lines: InvoiceLine[] = [];

  for (const reading of readings) {
    const consumption = reading.current.minus(reading.previous);
    const amount = consumption.times(reading.unitPrice);

    if (reading.kind === 'ELECTRICITY') electricity = electricity.plus(amount);
    else water = water.plus(amount);

    lines.push({
      kind: reading.kind,
      consumption: consumption.toString(),
      unitPrice: reading.unitPrice.toFixed(2),
      amount: amount.toFixed(2),
    });
  }

  return {
    electricityAmount: electricity.toFixed(2),
    waterAmount: water.toFixed(2),
    totalAmount: electricity.plus(water).toFixed(2),
    lines,
  };
}

/** Hợp đồng + kiểm quyền: chủ phòng hoặc người thuê của hợp đồng đó. */
async function loadLease(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  const lease = await prisma.leaseContract.findUnique({
    where: { id: leaseId },
    select: {
      id: true,
      roomId: true,
      landlordId: true,
      renterId: true,
      status: true,
    },
  });
  if (!lease) throw new NotFoundException('Lease not found');

  const isLandlord = lease.landlordId === actor.id;
  const isRenter = lease.renterId === actor.id;
  const canModerate = can(actor, CAPABILITIES.ROOM_MODERATE);

  if (!isLandlord && !isRenter && !canModerate) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  return { lease, isLandlord, isRenter, canModerate };
}

/**
 * Sinh (hoặc cập nhật) hoá đơn một tháng từ chỉ số đã ghi.
 *
 * Chỉ chủ phòng được sinh — người thuê không tự tạo hoá đơn cho mình.
 * Gọi lại cùng tháng thì tính lại từ chỉ số hiện có (chủ phòng sửa chỉ số thì
 * hoá đơn theo đó), trừ khi hoá đơn đã được **cả hai bên** xác nhận: lúc đó
 * không tính lại nữa để không đổi số đã đối chiếu.
 */
export async function generateInvoice(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
  input: { period: string; note?: string },
) {
  const { isLandlord, canModerate } = await loadLease(prisma, leaseId, actor);

  if (!isLandlord && !canModerate) {
    throw new ForbiddenException('Chỉ chủ phòng được lập hoá đơn');
  }

  const period = monthStart(input.period);

  const readings = await prisma.meterReading.findMany({
    where: { leaseId, period },
    orderBy: { kind: 'asc' },
  });

  if (readings.length === 0) {
    throw new BadRequestException(
      'Chưa có chỉ số nào được ghi cho tháng này. Ghi chỉ số trước khi lập hoá đơn.',
    );
  }

  const existing = await prisma.utilityInvoice.findUnique({
    where: { leaseId_period: { leaseId, period } },
    select: {
      id: true,
      renterConfirmedAt: true,
      landlordConfirmedAt: true,
    },
  });

  // Đã đối chiếu xong thì không tính lại — số đã chốt với người thuê
  if (existing?.renterConfirmedAt && existing.landlordConfirmedAt) {
    throw new BadRequestException(
      'Hoá đơn tháng này đã được cả hai bên xác nhận, không tính lại',
    );
  }

  const totals = sumInvoice(readings);
  const data = {
    electricityAmount: new Prisma.Decimal(totals.electricityAmount),
    waterAmount: new Prisma.Decimal(totals.waterAmount),
    totalAmount: new Prisma.Decimal(totals.totalAmount),
    note: input.note ?? null,
  };

  const invoice = existing
    ? await prisma.utilityInvoice.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.utilityInvoice.create({
        data: { leaseId, period, ...data },
      });

  return { ...toInvoiceResponse(invoice), lines: totals.lines };
}

/** Đổi tiền sang chuỗi để trả API (`BR-MONEY-002`). */
export function toInvoiceResponse<T extends Record<string, unknown>>(
  invoice: T,
): T {
  const result: Record<string, unknown> = { ...invoice };
  for (const field of ['electricityAmount', 'waterAmount', 'totalAmount']) {
    const value = result[field];
    if (value instanceof Prisma.Decimal) {
      result[field] = value.toFixed(2);
    }
  }
  return result as T;
}

/**
 * Một bên xác nhận đã đối chiếu hoá đơn (`FR-LEASE-003`).
 *
 * `ADR-019`: đây là ghi nhận, **không** phải xác nhận đã trả tiền. Đủ hai bên
 * thì hoá đơn coi như chốt và không tính lại được.
 */
export async function confirmInvoice(
  prisma: PrismaService,
  invoiceId: string,
  actor: MeterActor,
) {
  const invoice = await prisma.utilityInvoice.findUnique({
    where: { id: invoiceId },
    include: {
      lease: { select: { landlordId: true, renterId: true } },
    },
  });
  if (!invoice) throw new NotFoundException('Invoice not found');

  const isLandlord = invoice.lease.landlordId === actor.id;
  const isRenter = invoice.lease.renterId === actor.id;
  if (!isLandlord && !isRenter) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  const now = new Date();
  const updated = await prisma.utilityInvoice.update({
    where: { id: invoiceId },
    data: isLandlord
      ? { landlordConfirmedAt: invoice.landlordConfirmedAt ?? now }
      : { renterConfirmedAt: invoice.renterConfirmedAt ?? now },
  });

  return toInvoiceResponse(updated as unknown as Record<string, unknown>);
}

/** Danh sách hoá đơn của một hợp đồng, mới nhất trước. */
export async function listInvoices(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  await loadLease(prisma, leaseId, actor);

  const invoices = await prisma.utilityInvoice.findMany({
    where: { leaseId },
    orderBy: { period: 'desc' },
  });

  return invoices.map((invoice) =>
    toInvoiceResponse(invoice as unknown as Record<string, unknown>),
  );
}
