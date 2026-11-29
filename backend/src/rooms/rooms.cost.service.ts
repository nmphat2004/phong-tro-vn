import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CostKind, CostUnit, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { extractDistrict } from './rooms.district';
import {
  breakdownExplanation,
  buildCostBreakdown,
  type CostBreakdown,
} from './rooms.cost';

export interface CostItemDto {
  kind: CostKind;
  amount: string;
  unit: CostUnit;
  note?: string;
}

/**
 * Các khoản chi phí của tin và bảng tổng chi phí tháng (`FR-MONEY-001`).
 *
 * Tách khỏi `rooms.service.ts` (đã 84 dòng, gần trần) và vì đây là nghiệp vụ
 * tiền riêng: cộng theo đơn vị, trả khoảng chứ không một số (`BR-MONEY-007`).
 */
@Injectable()
export class RoomCostService {
  constructor(private prisma: PrismaService) {}

  /**
   * Thay toàn bộ danh sách khoản chi phí của một tin.
   *
   * Dùng "thay toàn bộ" thay vì sửa từng dòng: form phía web gửi cả bảng, và
   * xoá-rồi-tạo trong một transaction tránh trạng thái nửa vời khi hai lần lưu
   * chồng nhau.
   */
  async replaceCostItems(
    roomId: string,
    ownerId: string,
    user: { role?: string | null; capabilities?: string[] | null },
    items: CostItemDto[],
  ) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, ownerId: true, deletedAt: true },
    });
    if (!room || room.deletedAt) throw new NotFoundException('Room not found');

    const isOwner = room.ownerId === ownerId;
    if (!isOwner) {
      throw new BadRequestException('Chỉ chủ phòng sửa được chi phí của tin');
    }

    // BR-MONEY-001: không có khoản âm; BR-MONEY-008: ONE_TIME chỉ cho OTHER
    for (const item of items) {
      const amount = new Prisma.Decimal(item.amount);
      if (amount.isNegative()) {
        throw new BadRequestException(
          `Khoản "${item.kind}" không được âm (BR-MONEY-001)`,
        );
      }
      if (item.unit === 'ONE_TIME' && item.kind !== 'OTHER') {
        throw new BadRequestException(
          'Khoản trả một lần chỉ dùng cho loại "Khoản khác" (BR-MONEY-008)',
        );
      }
    }

    await this.prisma.$transaction([
      this.prisma.roomCostItem.deleteMany({ where: { roomId } }),
      ...(items.length > 0
        ? [
            this.prisma.roomCostItem.createMany({
              data: items.map((item) => ({
                roomId,
                kind: item.kind,
                amount: new Prisma.Decimal(item.amount),
                unit: item.unit,
                note: item.note ?? null,
              })),
            }),
          ]
        : []),
    ]);

    return this.getCostItems(roomId);
  }

  /** Danh sách khoản thô (số tiền dạng chuỗi — `BR-MONEY-002`). */
  async getCostItems(roomId: string) {
    const items = await this.prisma.roomCostItem.findMany({
      where: { roomId },
      orderBy: { createdAt: 'asc' },
    });

    return items.map((item) => ({
      id: item.id,
      kind: item.kind,
      amount: item.amount.toFixed(2),
      unit: item.unit,
      note: item.note,
    }));
  }

  /**
   * Bảng tổng chi phí tháng (`GET /rooms/:id/cost-breakdown`).
   *
   * Tin không khai khoản nào thì **vẫn trả bảng** dựa trên giá thuê trong
   * `Room`, kèm ghi chú rằng các khoản khác chưa được khai — trả rỗng sẽ khiến
   * người dùng tưởng phòng không có chi phí nào khác.
   */
  async getBreakdown(
    roomId: string,
    occupants = 1,
  ): Promise<
    CostBreakdown & {
      explanation: string;
      missingKinds: CostKind[];
      /** Quận tách từ địa chỉ tin, cho dòng so mặt bằng (`FR-MONEY-003`). */
      district: string | null;
    }
  > {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        price: true,
        electricityCost: true,
        waterCost: true,
        waterChargeType: true,
        deposit: true,
        address: true,
        deletedAt: true,
        costItems: {
          select: { kind: true, amount: true, unit: true, note: true },
        },
      },
    });
    if (!room || room.deletedAt) throw new NotFoundException('Room not found');

    const items = [...room.costItems];

    // Tin cũ chưa khai bảng chi phí: suy từ các cột tiền đang có trên `Room`
    // để bảng không rỗng. Đơn vị suy đúng loại: điện luôn là đ/kWh, nước phụ
    // thuộc `waterChargeType` (`BR-MONEY-004`).
    const hasKind = (kind: CostKind) => items.some((i) => i.kind === kind);

    if (!hasKind('RENT') && room.price.greaterThan(0)) {
      items.push({
        kind: 'RENT',
        amount: room.price,
        unit: 'PER_MONTH',
        note: 'Lấy từ giá thuê trên tin',
      });
    }
    if (!hasKind('ELECTRICITY') && room.electricityCost.greaterThan(0)) {
      items.push({
        kind: 'ELECTRICITY',
        amount: room.electricityCost,
        unit: 'PER_KWH',
        note: 'Lấy từ đơn giá điện trên tin',
      });
    }
    if (!hasKind('WATER') && room.waterCost.greaterThan(0)) {
      items.push({
        kind: 'WATER',
        amount: room.waterCost,
        unit: room.waterChargeType === 'PER_MONTH' ? 'PER_MONTH' : 'PER_M3',
        note: 'Lấy từ đơn giá nước trên tin',
      });
    }

    const breakdown = buildCostBreakdown(items, occupants);

    // Nói rõ khoản nào tin CHƯA khai, để người dùng biết còn thiếu gì
    const expectedKinds: CostKind[] = [
      'RENT',
      'ELECTRICITY',
      'WATER',
      'INTERNET',
      'PARKING',
      'MANAGEMENT',
      'GARBAGE',
    ];
    const missingKinds = expectedKinds.filter(
      (kind) => !breakdown.lines.some((line) => line.kind === kind),
    );

    return {
      ...breakdown,
      explanation: breakdownExplanation(breakdown),
      missingKinds,
      // REQ: FR-MONEY-003 — web cần tên quận để so mặt bằng điện nước. Tách ở
      // backend để web và job tổng hợp dùng cùng một logic.
      district: extractDistrict(room.address),
    };
  }
}
