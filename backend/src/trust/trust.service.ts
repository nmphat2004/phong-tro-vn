import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MODEL_VERSION,
  computeTrustScore,
  type TrustInput,
} from './trust.config';
import { countOverdueTickets } from '../lease/lease.ticket';

/**
 * Tính và lưu điểm uy tín chủ phòng (`FR-TRUST-003`).
 *
 * `BR-TRUST-005`: chỉ đếm khiếu nại **đã kết luận chủ phòng có lỗi**
 * (`RESOLVED` và `againstUserId` là chủ phòng) — khiếu nại đang mở **không**
 * được hạ điểm ai.
 *
 * Job đêm gọi `recompute`; API đọc bản mới nhất qua `latest`.
 */
@Injectable()
export class TrustService {
  constructor(private prisma: PrismaService) {}

  /**
   * Gom số liệu thật của một chủ phòng rồi tính điểm.
   *
   * Mọi thứ đọc từ CSDL đều là **số đếm/tỷ lệ**, không phải tiền — nên dùng
   * `number` ở đây không vi phạm `BR-MONEY-002` (điểm uy tín không phải tiền).
   */
  async gatherInput(landlordId: string): Promise<TrustInput> {
    const [reviews, rooms, upheldDisputes, conversations] = await Promise.all([
      this.prisma.review.aggregate({
        where: { room: { ownerId: landlordId }, isVerified: true },
        _count: { id: true },
        _avg: { rating: true },
      }),
      this.prisma.room.findMany({
        where: { ownerId: landlordId },
        select: { status: true, deletedAt: true },
      }),
      // BR-TRUST-005: chỉ khiếu nại ĐÃ KẾT LUẬN chủ phòng có lỗi
      this.prisma.dispute.count({
        where: {
          againstUserId: landlordId,
          status: 'RESOLVED',
        },
      }),
      // Dữ liệu tốc độ trả lời: hội thoại của các phòng thuộc chủ này
      this.prisma.conversation.findMany({
        where: { room: { ownerId: landlordId } },
        select: { id: true },
        take: 200,
      }),
    ]);

    // Đánh giá đã xác thực đã thuê (mức 2–3), để tính tỷ lệ xác thực
    const verifiedRentalCount = await this.prisma.review.count({
      where: {
        room: { ownerId: landlordId },
        isVerified: true,
        rentalVerification: { in: ['LANDLORD_CONFIRMED', 'BOTH_CONFIRMED'] },
        revokedAt: null,
      },
    });

    const activeRooms = rooms.filter((room) => room.deletedAt === null);
    const hiddenRoomCount = activeRooms.filter(
      (room) => room.status === 'HIDDEN',
    ).length;

    // `BR-LEASE-012`: phiếu sửa chữa quá hạn — trước đây công thức không thấy
    // dù `countOverdueTickets()` đã viết.
    const [overdueTicketCount, totalTicketCount] = await Promise.all([
      countOverdueTickets(this.prisma, landlordId),
      this.prisma.maintenanceTicket.count({
        where: { lease: { landlordId } },
      }),
    ]);

    const medianResponseHours = await this.medianResponseHours(
      conversations.map((conversation) => conversation.id),
    );

    return {
      reviewCount: reviews._count.id,
      verifiedReviewCount: verifiedRentalCount,
      avgRating: reviews._avg.rating ?? 0,
      medianResponseHours,
      hiddenRoomCount,
      totalRoomCount: activeRooms.length,
      upheldDisputeCount: upheldDisputes,
      overdueTicketCount,
      totalTicketCount,
    };
  }

  /**
   * Trung vị số giờ từ lúc người thuê nhắn tới lúc chủ phòng trả lời.
   *
   * Chỉ tính cặp "tin của người thuê → tin trả lời kế tiếp của chủ phòng".
   * Mẫu ít hơn 3 cặp thì trả `null` để thành phần này bị loại khỏi phép chia
   * (không phạt chủ phòng mới chưa có dữ liệu).
   */
  async medianResponseHours(conversationIds: string[]): Promise<number | null> {
    if (conversationIds.length === 0) return null;

    const messages = await this.prisma.message.findMany({
      where: { conversationId: { in: conversationIds } },
      select: {
        conversationId: true,
        senderId: true,
        sentAt: true,
        conversation: {
          select: { renterId: true, room: { select: { ownerId: true } } },
        },
      },
      orderBy: { sentAt: 'asc' },
      take: 2000,
    });

    const gaps: number[] = [];
    // Cặp cuối cùng theo hội thoại: tin nhắn chưa được trả lời
    const pending = new Map<string, Date>();

    for (const message of messages) {
      const isRenter = message.senderId === message.conversation.renterId;
      const isOwner = message.senderId === message.conversation.room.ownerId;

      if (isRenter) {
        // Giữ tin đầu tiên chưa trả lời, không ghi đè bằng tin sau
        if (!pending.has(message.conversationId)) {
          pending.set(message.conversationId, message.sentAt);
        }
      } else if (isOwner) {
        const askedAt = pending.get(message.conversationId);
        if (askedAt) {
          const hours =
            (message.sentAt.getTime() - askedAt.getTime()) / (60 * 60 * 1000);
          if (hours >= 0) gaps.push(hours);
          pending.delete(message.conversationId);
        }
      }
    }

    if (gaps.length < 3) return null;

    gaps.sort((a, b) => a - b);
    const middle = Math.floor(gaps.length / 2);
    const median =
      gaps.length % 2 === 0
        ? (gaps[middle - 1] + gaps[middle]) / 2
        : gaps[middle];

    return Math.round(median * 100) / 100;
  }

  /**
   * Tính lại và **lưu** một dòng điểm mới (job đêm gọi).
   *
   * Lưu lịch sử thay vì ghi đè: `BR-TRUST-006` cần ngày tính, và đổi công thức
   * thì phải đối chiếu được điểm cũ với điểm mới.
   */
  async recompute(landlordId: string) {
    const input = await this.gatherInput(landlordId);
    const result = computeTrustScore(input);

    const saved = await this.prisma.landlordTrustScore.create({
      data: {
        landlordId,
        score: result.score,
        components: result.components as unknown as Prisma.InputJsonValue,
        sampleSize: result.sampleSize,
        reviewCount: input.reviewCount,
        verifiedReviewCount: input.verifiedReviewCount,
        avgRating: new Prisma.Decimal(input.avgRating.toFixed(2)),
        medianResponseHours:
          input.medianResponseHours === null
            ? null
            : new Prisma.Decimal(input.medianResponseHours.toFixed(2)),
        hiddenRoomCount: input.hiddenRoomCount,
        upheldDisputeCount: input.upheldDisputeCount,
        modelVersion: MODEL_VERSION,
      },
    });

    return { ...saved, insufficientData: result.insufficientData };
  }

  /**
   * Điểm mới nhất của một chủ phòng (`GET /users/:id/trust`).
   *
   * `BR-TRUST-006`: **luôn** trả `sampleSize` + `computedAt`; dưới ngưỡng mẫu
   * thì trả `insufficientData: true` và **bỏ `score`** — không để nơi hiển thị
   * vô tình hiện một con số không đáng tin.
   */
  async latest(landlordId: string) {
    const latest = await this.prisma.landlordTrustScore.findFirst({
      where: { landlordId },
      orderBy: { computedAt: 'desc' },
    });

    if (!latest) {
      return {
        landlordId,
        insufficientData: true,
        sampleSize: 0,
        computedAt: null,
        message: 'Chưa đủ dữ liệu để tính điểm uy tín',
      };
    }

    const insufficientData = latest.sampleSize < 3;

    return {
      landlordId,
      ...(insufficientData ? {} : { score: latest.score }),
      insufficientData,
      sampleSize: latest.sampleSize,
      components: latest.components,
      reviewCount: latest.reviewCount,
      verifiedReviewCount: latest.verifiedReviewCount,
      avgRating: latest.avgRating.toFixed(2),
      medianResponseHours:
        latest.medianResponseHours === null
          ? null
          : latest.medianResponseHours.toFixed(2),
      hiddenRoomCount: latest.hiddenRoomCount,
      upheldDisputeCount: latest.upheldDisputeCount,
      modelVersion: latest.modelVersion,
      computedAt: latest.computedAt,
    };
  }

  /** Lịch sử điểm, mới nhất trước (`GET /users/:id/trust/history`). */
  async history(landlordId: string, limit = 30) {
    const rows = await this.prisma.landlordTrustScore.findMany({
      where: { landlordId },
      orderBy: { computedAt: 'desc' },
      take: limit,
      select: {
        score: true,
        sampleSize: true,
        modelVersion: true,
        computedAt: true,
      },
    });

    return rows.map((row) => ({
      ...row,
      // Không hiện điểm khi mẫu quá ít, kể cả trong lịch sử
      score: row.sampleSize < 3 ? null : row.score,
    }));
  }
}
