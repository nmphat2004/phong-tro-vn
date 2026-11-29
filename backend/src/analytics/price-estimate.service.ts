import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  PRICE_MODEL_VERSION,
  buildPriceBadge,
  classifyPrice,
  type PriceBadge,
} from './price-badge';

/**
 * Lưu và đọc kết quả ước lượng giá của tin (`FR-PRICE-004`).
 *
 * `analytics` tính khoảng giá; service này lưu lại để tin có huy hiệu mà không
 * phải chạy mô hình mỗi lần xem.
 */
@Injectable()
export class PriceEstimateService {
  constructor(private prisma: PrismaService) {}

  /**
   * Lưu một kết quả ước lượng mới cho tin.
   *
   * Mỗi lần tính sinh **một dòng** (giữ lịch sử) để đổi mô hình còn đối chiếu
   * được điểm cũ — cùng cách làm với điểm uy tín.
   */
  async save(input: {
    roomId: string;
    estimatedPrice: string;
    minPrice: string;
    maxPrice: string;
    sampleSize: number;
    /** Giá hiện tại của tin, để quy ra mức. Bỏ trống thì đọc từ `Room`. */
    roomPrice?: string;
  }) {
    const min = new Prisma.Decimal(input.minPrice);
    const max = new Prisma.Decimal(input.maxPrice);

    let price = input.roomPrice ? new Prisma.Decimal(input.roomPrice) : null;

    if (!price) {
      const room = await this.prisma.room.findUnique({
        where: { id: input.roomId },
        select: { price: true },
      });
      if (!room) throw new NotFoundException('Room not found');
      price = room.price;
    }

    const level = classifyPrice(price, { minPrice: min, maxPrice: max });

    return this.prisma.priceEstimate.create({
      data: {
        roomId: input.roomId,
        estimatedPrice: new Prisma.Decimal(input.estimatedPrice),
        minPrice: min,
        maxPrice: max,
        level,
        sampleSize: input.sampleSize,
        modelVersion: PRICE_MODEL_VERSION,
      },
    });
  }

  /**
   * Huy hiệu giá của tin (`GET /rooms/:id/price-badge`).
   *
   * `BR-PRICE-010`: dưới 5 mẫu thì trả `level: null` + lý do, **không** hiện
   * nhãn. `BR-PRICE-009`: luôn kèm `sampleSize`, `computedAt`, câu miễn trừ.
   */
  async getBadge(roomId: string): Promise<PriceBadge & { roomId: string }> {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, deletedAt: true },
    });
    if (!room || room.deletedAt) throw new NotFoundException('Room not found');

    const latest = await this.prisma.priceEstimate.findFirst({
      where: { roomId },
      orderBy: { computedAt: 'desc' },
    });

    return { roomId, ...buildPriceBadge(latest) };
  }
}
