import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FakeListingService } from './fake-listing.service';
import { FakeReviewService } from './fake-review.service';

/** Kết quả chấm của một lần chạy. */
export interface FraudOutcome {
  score: number;
  action: string;
  reasons: string[];
  details: Record<string, number>;
}

/**
 * Lưu và đọc kết quả chấm gian lận (`ENG-016`).
 *
 * Trước đây admin chấm lại **toàn bộ** mỗi lần mở danh sách: trang 10 tin =
 * 60+ truy vấn cho một lần F5. Nay chấm xong thì lưu; danh sách chỉ đọc bản
 * mới nhất. Vẫn giữ đường "chấm lại theo yêu cầu" cho nút bấm tay.
 *
 * `ENG-017` gom ngưỡng ở `fraud.config.ts`; ở đây không tự quyết ngưỡng.
 */
@Injectable()
export class FraudScoreService {
  private readonly logger = new Logger(FraudScoreService.name);

  constructor(
    private prisma: PrismaService,
    private fakeListingService: FakeListingService,
    private fakeReviewService: FakeReviewService,
  ) {}

  /** Chấm một tin và lưu kết quả. Trả `null` nếu chấm lỗi (đã log). */
  async analyzeAndStoreRoom(
    roomId: string,
    persistStatus = false,
  ): Promise<FraudOutcome | null> {
    try {
      const result = await this.fakeListingService.analyzeRoom(
        roomId,
        persistStatus,
      );
      await this.store({ ...result, roomId });
      return result;
    } catch (error) {
      this.logFailed('tin', roomId, error);
      return null;
    }
  }

  /** Chấm một đánh giá và lưu kết quả. Trả `null` nếu chấm lỗi (đã log). */
  async analyzeAndStoreReview(input: {
    reviewId: string;
    reviewerId: string;
    roomId: string;
    rating: number;
    comment: string;
    createdAt: Date;
    ipAddress?: string;
  }): Promise<FraudOutcome | null> {
    try {
      const result = await this.fakeReviewService.analyze(
        input.reviewerId,
        input.roomId,
        input.rating,
        input.comment,
        input.createdAt,
        input.ipAddress,
      );
      await this.store({ ...result, reviewId: input.reviewId });
      return result;
    } catch (error) {
      this.logFailed('đánh giá', input.reviewId, error);
      return null;
    }
  }

  /**
   * Kết quả chấm mới nhất của nhiều tin (một truy vấn), để danh sách admin
   * không phải chấm lại. Tin chưa chấm lần nào thì không có khoá trong map.
   */
  async latestForRooms(roomIds: string[]): Promise<Map<string, FraudOutcome>> {
    if (roomIds.length === 0) return new Map();

    const rows = await this.prisma.fraudScore.findMany({
      where: { roomId: { in: roomIds } },
      orderBy: { createdAt: 'desc' },
      distinct: ['roomId'],
    });

    return new Map(
      rows.map((row) => [
        row.roomId as string,
        {
          score: row.score,
          action: row.action,
          reasons: row.reasons,
          details: row.details as Record<string, number>,
        },
      ]),
    );
  }

  /** Kết quả chấm mới nhất của nhiều đánh giá (một truy vấn). */
  async latestForReviews(
    reviewIds: string[],
  ): Promise<Map<string, FraudOutcome>> {
    if (reviewIds.length === 0) return new Map();

    const rows = await this.prisma.fraudScore.findMany({
      where: { reviewId: { in: reviewIds } },
      orderBy: { createdAt: 'desc' },
      distinct: ['reviewId'],
    });

    return new Map(
      rows.map((row) => [
        row.reviewId as string,
        {
          score: row.score,
          action: row.action,
          reasons: row.reasons,
          details: row.details as Record<string, number>,
        },
      ]),
    );
  }

  private async store(
    outcome: FraudOutcome & { roomId?: string; reviewId?: string },
  ): Promise<void> {
    await this.prisma.fraudScore.create({
      data: {
        roomId: outcome.roomId ?? null,
        reviewId: outcome.reviewId ?? null,
        score: outcome.score,
        action: outcome.action,
        reasons: outcome.reasons,
        details: outcome.details as Prisma.InputJsonValue,
      },
    });
  }

  private logFailed(target: string, id: string, error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Chấm gian lận ${target} ${id} lỗi: ${reason}`);
  }
}
