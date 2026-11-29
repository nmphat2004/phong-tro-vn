import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  PRICE_MODEL_VERSION,
  buildPriceBadge,
  classifyPrice,
  type PriceBadge,
} from './price-badge';

/** Số tin tối đa một lượt lấy huy hiệu — danh sách chỉ hiện 12–24 tin. */
export const MAX_BADGE_BATCH = 50;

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

  /**
   * Huy hiệu giá của **nhiều tin** trong một lượt (`ENG-026`).
   *
   * **Vì sao cần:** trang danh sách `/rooms` hiện 12 tin. Gọi `getBadge` 12 lần
   * là 12 request cho một màn — vừa chậm vừa tốn. Nhưng nếu không có huy hiệu
   * trong danh sách thì `FR-PRICE-004` chỉ hiện được ở trang chi tiết: người
   * thuê phải mở từng tin mới biết giá có hợp lý không, đúng lúc họ cần biết
   * nhất là lúc đang lướt danh sách.
   *
   * Dùng một truy vấn `findMany` lấy bản mới nhất của mỗi tin (`distinct` +
   * `orderBy` giảm dần, Prisma trả dòng đầu của mỗi nhóm), rồi dựng nhãn bằng
   * **cùng** `buildPriceBadge()` với endpoint lẻ — một nguồn luật, không hai.
   *
   * `BR-PRICE-010`: tin dưới 5 mẫu **vẫn có mặt** trong kết quả nhưng với
   * `level: null` + `hiddenReason`; web tự bỏ qua. Không lọc ở đây để chỗ gọi
   * còn biết "tin này chưa đủ mẫu" khác với "tin này không tồn tại".
   */
  async getBadges(
    roomIds: string[],
  ): Promise<(PriceBadge & { roomId: string })[]> {
    if (roomIds.length === 0) return [];

    // Chặn trên: danh sách chỉ hiện 12–24 tin, nhưng API công khai nên không
    // được để một tham số tuỳ ý kéo cả bảng.
    const ids = [...new Set(roomIds)].slice(0, MAX_BADGE_BATCH);

    const rooms = await this.prisma.room.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true },
    });
    const existing = new Set(rooms.map((room) => room.id));

    const estimates = await this.prisma.priceEstimate.findMany({
      where: { roomId: { in: ids } },
      orderBy: [{ roomId: 'asc' }, { computedAt: 'desc' }],
      distinct: ['roomId'],
    });

    const byRoom = new Map(estimates.map((row) => [row.roomId, row]));

    return ids
      .filter((id) => existing.has(id))
      .map((roomId) => ({
        roomId,
        ...buildPriceBadge(byRoom.get(roomId) ?? null),
      }));
  }
}
