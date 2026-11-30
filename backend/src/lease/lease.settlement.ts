import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDong, toDong } from '@phongtro/money';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import { assertCanDeductDeposit } from './lease.move-in';
import type { MeterActor } from './lease.invoice';

/**
 * Tất toán trả phòng (`FR-LEASE-005`).
 *
 * **Bài toán thật:** lúc trả phòng hai bên cãi nhau về cọc; không có bản tính
 * nào cả hai đồng ý. Hàm ở đây tạo ra bản tính đó, và quan trọng hơn: **chặn
 * những phép trừ không có căn cứ**.
 *
 * `BR-LEASE-003`: số trả lại = cọc − điện/nước còn nợ − hư hỏng **đã có biên
 * bản**. Số còn nợ không vượt quá cọc; vượt thì phải có biên bản hai bên.
 * `BR-LEASE-005`: chỉ trừ hư hỏng khi có biên bản nhận phòng đủ hai bên.
 * `BR-LEASE-013`: không chốt tất toán khi còn khiếu nại đang mở.
 */

export interface DamageItem {
  /** Khu vực/thiết bị — PHẢI khớp một dòng trong biên bản nhận phòng. */
  area: string;
  amount: string;
  note?: string;
}

export interface CreateSettlementInput {
  /** Cọc đang giữ; bỏ trống thì đọc từ hợp đồng. */
  depositHeld?: string;
  unpaidUtilities?: string;
  damages?: DamageItem[];
  note?: string;
}

/** Kết quả tính tất toán, tách khỏi phần lưu để test được. */
export interface SettlementMath {
  depositHeld: string;
  unpaidUtilities: string;
  damageTotal: string;
  refundAmount: string;
  /** `true` = tổng trừ vượt quá cọc, người thuê còn nợ lại. */
  exceedsDeposit: boolean;
  /** Số còn nợ lại (khi vượt cọc), để hiển thị rõ. */
  outstandingAmount: string;
}

/**
 * Tính bản tất toán (`BR-LEASE-003`).
 *
 * Cố ý **không** cho `refundAmount` âm: "trả lại -500.000đ" là con số vô nghĩa
 * với người dùng. Khi phần trừ vượt cọc, trả `refundAmount = 0` kèm
 * `outstandingAmount` để hai bên thấy rõ người thuê còn nợ bao nhiêu.
 */
export function computeSettlement(input: {
  depositHeld: Prisma.Decimal;
  unpaidUtilities: Prisma.Decimal;
  damages: { amount: Prisma.Decimal }[];
}): SettlementMath {
  /**
   * `ENG-004`: dùng `@phongtro/money` (bigint đồng) thay vì `Prisma.Decimal` để
   * làm phép cộng/trừ tiền.
   *
   * **Vì sao:** `Decimal` là kiểu **lưu trữ** của CSDL, không phải kiểu tính
   * toán nghiệp vụ. Dùng nó ở đây khiến luật tiền bị khoá vào Prisma: cùng phép
   * tính ấy không dùng lại được ở web hay ở job, và mỗi lần đổi ORM là phải viết
   * lại. `@phongtro/money` là hàm thuần, có test riêng, và cùng bộ luật làm tròn
   * (`BR-MONEY-006`: nửa lên về đồng).
   *
   * Đầu vào/ra vẫn là chuỗi thập phân — `Decimal.toFixed(2)` chỉ để chuyển kiểu
   * ở biên, không tham gia phép tính.
   */
  const deposit = toDong(input.depositHeld.toFixed(2));
  const unpaid = toDong(input.unpaidUtilities.toFixed(2));
  const damageTotal = input.damages.reduce(
    (total, damage) => total + toDong(damage.amount.toFixed(2)),
    0n,
  );

  const deductions = unpaid + damageTotal;
  const rawRefund = deposit - deductions;
  const exceedsDeposit = rawRefund < 0n;

  return {
    depositHeld: fromDong(deposit),
    unpaidUtilities: fromDong(unpaid),
    damageTotal: fromDong(damageTotal),
    refundAmount: exceedsDeposit ? '0.00' : fromDong(rawRefund),
    exceedsDeposit,
    outstandingAmount: exceedsDeposit ? fromDong(-rawRefund) : '0.00',
  };
}

/** Lấy hợp đồng và kiểm người dùng là một bên. */
async function loadLease(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  const lease = await prisma.leaseContract.findUnique({
    where: { id: leaseId },
    select: {
      id: true,
      landlordId: true,
      renterId: true,
      deposit: true,
    },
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
 * Chủ phòng lập bản tất toán (`POST /lease/:id/settlement`).
 *
 * Ba cổng chặn, theo thứ tự từ chứng từ tới tiền:
 * 1. `BR-LEASE-005` — chưa có biên bản đủ hai bên thì **không được trừ hư hỏng**.
 * 2. Mỗi mục hư hỏng **phải khớp một dòng trong biên bản** — không cho trừ
 *    khoản không ai ghi nhận lúc nhận phòng.
 * 3. `BR-LEASE-003` — tính lại bằng `computeSettlement`, không nhận số đã tính
 *    từ ngoài vào.
 */
export async function createSettlement(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
  input: CreateSettlementInput,
) {
  const { lease, isLandlord } = await loadLease(prisma, leaseId, actor);

  if (!isLandlord && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ chủ phòng lập bản tất toán');
  }

  const damages = input.damages ?? [];

  // REQ: BR-LEASE-005 (chỉ trừ hư hỏng khi có biên bản đủ hai bên)
  if (damages.length > 0) {
    await assertCanDeductDeposit(prisma, leaseId);

    const report = await prisma.moveInReport.findUnique({
      where: { leaseId },
      select: { items: { select: { area: true } } },
    });
    const documentedAreas = new Set(
      (report?.items ?? []).map((item) => item.area.trim().toLowerCase()),
    );

    for (const damage of damages) {
      if (!documentedAreas.has(damage.area.trim().toLowerCase())) {
        throw new BadRequestException(
          `Không trừ được "${damage.area}" vì mục này không có trong biên bản nhận phòng (BR-LEASE-005)`,
        );
      }
    }
  }

  const depositHeld = input.depositHeld
    ? new Prisma.Decimal(input.depositHeld)
    : lease.deposit;
  const unpaidUtilities = new Prisma.Decimal(input.unpaidUtilities ?? '0');

  if (depositHeld.isNegative() || unpaidUtilities.isNegative()) {
    throw new BadRequestException('Số tiền không được âm');
  }

  const damageDecimals = damages.map((damage) => ({
    area: damage.area.trim(),
    amount: new Prisma.Decimal(damage.amount),
    note: damage.note ?? null,
  }));

  for (const damage of damageDecimals) {
    if (damage.amount.isNegative()) {
      throw new BadRequestException(
        `Khoản hư hỏng "${damage.area}" không được âm (BR-LEASE-003)`,
      );
    }
  }

  const math = computeSettlement({
    depositHeld,
    unpaidUtilities,
    damages: damageDecimals,
  });

  const existing = await prisma.leaseSettlement.findUnique({
    where: { leaseId },
    select: { id: true, completedAt: true },
  });

  if (existing?.completedAt) {
    throw new BadRequestException(
      'Bản tất toán đã được cả hai bên chốt, không sửa được nữa',
    );
  }

  if (existing) {
    await prisma.leaseSettlement.delete({ where: { id: existing.id } });
  }

  return prisma.leaseSettlement.create({
    data: {
      leaseId,
      depositHeld,
      unpaidUtilities,
      damages: damageDecimals as unknown as Prisma.InputJsonValue,
      damageTotal: new Prisma.Decimal(math.damageTotal),
      refundAmount: new Prisma.Decimal(math.refundAmount),
      note: input.note ?? null,
      status: 'DRAFT',
    },
  });
}

/**
 * Một bên xác nhận bản tất toán (`PUT /settlements/:id/confirm`).
 *
 * `BR-LEASE-013`: **không chốt** khi còn khiếu nại đang mở — chốt rồi mới phát
 * hiện tranh chấp thì bản tất toán đã thành chứng từ, hai bên hết đường sửa.
 */
export async function confirmSettlement(
  prisma: PrismaService,
  settlementId: string,
  actor: MeterActor,
) {
  const settlement = await prisma.leaseSettlement.findUnique({
    where: { id: settlementId },
    include: {
      lease: {
        select: {
          id: true,
          roomId: true,
          landlordId: true,
          renterId: true,
        },
      },
    },
  });
  if (!settlement) throw new NotFoundException('Settlement not found');

  const isLandlord = settlement.lease.landlordId === actor.id;
  const isRenter = settlement.lease.renterId === actor.id;
  if (!isLandlord && !isRenter) {
    throw new ForbiddenException('Bạn không phải bên của hợp đồng này');
  }

  // REQ: BR-LEASE-013 (còn khiếu nại mở thì chưa chốt được)
  const openDisputes = await prisma.dispute.count({
    where: {
      OR: [
        { openedById: settlement.lease.landlordId },
        { openedById: settlement.lease.renterId },
        { againstUserId: settlement.lease.landlordId },
        { againstUserId: settlement.lease.renterId },
      ],
      status: { in: ['OPEN', 'IN_REVIEW'] },
    },
  });

  if (openDisputes > 0) {
    throw new BadRequestException(
      `Còn ${openDisputes} khiếu nại đang mở liên quan tới hợp đồng này — chưa chốt tất toán được (BR-LEASE-013)`,
    );
  }

  const now = new Date();
  const landlordAt = isLandlord
    ? (settlement.landlordConfirmedAt ?? now)
    : settlement.landlordConfirmedAt;
  const renterAt = isRenter
    ? (settlement.renterConfirmedAt ?? now)
    : settlement.renterConfirmedAt;
  const complete = landlordAt !== null && renterAt !== null;

  const updated = await prisma.leaseSettlement.update({
    where: { id: settlementId },
    data: {
      landlordConfirmedAt: landlordAt,
      renterConfirmedAt: renterAt,
      completedAt: complete ? (settlement.completedAt ?? now) : null,
      status: complete ? 'CONFIRMED' : settlement.status,
    },
    include: { lease: { select: { deposit: true } } },
  });

  /**
   * Đủ hai bên xác nhận thì đóng hợp đồng **và ẩn tin** (`ENG-030`).
   *
   * **Vì sao phải ẩn tin:** trước đây comment ghi "ẩn tin" nhưng code **chỉ đóng
   * hợp đồng**. Hệ quả: phòng đã trả vẫn nằm trong danh sách tìm kiếm với
   * trạng thái sẵn có, nên người thuê mới gọi hỏi một phòng không còn — và chủ
   * phòng phải tự vào sửa trạng thái, việc mà hệ thống biết chắc phải làm.
   *
   * Chỉ đổi tin còn `RENTED` sang `AVAILABLE`: nếu chủ phòng đã tự đặt `HIDDEN`
   * (đang sửa tin) thì **không ghi đè** — họ có ý định riêng.
   */
  if (complete) {
    await prisma.leaseContract.update({
      where: { id: settlement.lease.id },
      data: { status: 'ENDED' },
    });

    await prisma.room.updateMany({
      where: { id: settlement.lease.roomId, status: 'RENTED' },
      data: { status: 'AVAILABLE' },
    });
  }

  return updated;
}

/** Đọc bản tất toán của hợp đồng, kèm cờ đã chốt. */
export async function getSettlement(
  prisma: PrismaService,
  leaseId: string,
  actor: MeterActor,
) {
  await loadLease(prisma, leaseId, actor);

  const settlement = await prisma.leaseSettlement.findUnique({
    where: { leaseId },
  });

  return { settlement, completed: Boolean(settlement?.completedAt) };
}
