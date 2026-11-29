import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType, Sentiment } from '@prisma/client';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { FakeReviewService } from 'src/fraud/fake-review.service';
import { AiService } from '../analytics/ai.service';
import { NotificationsService } from '../notifications/notifications.service';
import { recalculateRoomRating } from './room-rating';
import {
  findLeaseForReview,
  raiseVerification,
  verificationFromLease,
} from './rental-verification';
import { CAPABILITIES, can } from '../auth/capabilities';

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    private prisma: PrismaService,
    private fakeReviewService: FakeReviewService,
    private aiService: AiService,
    private notificationsService: NotificationsService,
  ) {}

  async findByRoom(roomId: string, page: number = 1, limit: number = 10) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found');

    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where: { roomId, isVerified: true },
        include: {
          reviewer: {
            select: { id: true, fullName: true, avatarUrl: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.review.count({ where: { roomId, isVerified: true } }),
    ]);

    const avgScores = await this.prisma.review.aggregate({
      where: { roomId, isVerified: true },
      _avg: {
        rating: true,
        cleanRating: true,
        securityRating: true,
        locationRating: true,
        landlordRating: true,
      },
    });

    return {
      data: reviews,
      avgScores: avgScores._avg,
      meta: {
        total,
        page,
        limit,
        totalPage: Math.ceil(total / limit),
      },
    };
  }

  // Kiểm tra user có đủ điều kiện đánh giá phòng không
  // Điều kiện: user phải đã nhắn tin với chủ phòng về phòng đó (có Conversation)
  async checkReviewEligibility(
    roomId: string,
    userId: string,
  ): Promise<{ eligible: boolean; reason?: string }> {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found');

    // Chủ phòng không được đánh giá phòng mình
    if (room.ownerId === userId) {
      return {
        eligible: false,
        reason: 'Bạn không thể đánh giá phòng của chính mình',
      };
    }

    // Kiểm tra đã đánh giá chưa
    const existing = await this.prisma.review.findFirst({
      where: { roomId, reviewerId: userId },
    });
    if (existing) {
      return {
        eligible: false,
        reason: 'Bạn đã đánh giá phòng này rồi',
      };
    }

    // Kiểm tra có conversation (đã nhắn tin) với chủ phòng về phòng này không
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        roomId,
        renterId: userId,
      },
    });

    if (!conversation) {
      return {
        eligible: false,
        reason:
          'Bạn cần liên hệ với chủ phòng trước khi có thể đánh giá. Hãy nhắn tin để trao đổi về phòng.',
      };
    }

    return { eligible: true };
  }

  async create(
    roomId: string,
    reviewerId: string,
    dto: CreateReviewDto,
    ipAddress?: string,
  ) {
    const room = await this.prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Room not found');

    if (room.ownerId === reviewerId) {
      throw new ForbiddenException('Cannot review your own room');
    }

    const existing = await this.prisma.review.findFirst({
      where: { roomId, reviewerId },
    });

    if (existing)
      throw new BadRequestException('You have already reviewed this room');

    // Kiểm tra conversation (đã nhắn tin với chủ phòng)
    const conversation = await this.prisma.conversation.findFirst({
      where: {
        roomId,
        renterId: reviewerId,
      },
    });

    if (!conversation) {
      throw new ForbiddenException(
        'Bạn cần liên hệ với chủ phòng trước khi có thể đánh giá. Hãy nhắn tin để trao đổi về phòng.',
      );
    }

    const fraudResult = await this.fakeReviewService.analyze(
      reviewerId,
      roomId,
      dto.rating,
      dto.comment || '',
      undefined,
      ipAddress,
    );

    if (fraudResult.action === 'reject') {
      if (ipAddress) {
        // Tìm các review hoạt động cùng IP trong 24 giờ qua
        const reviewsToInvalidate = await this.prisma.review.findMany({
          where: {
            ipAddress,
            isVerified: true,
            createdAt: {
              gte: new Date(Date.now() - 86400000),
            },
          },
          select: { roomId: true },
        });

        if (reviewsToInvalidate.length > 0) {
          // Reset isVerified thành false
          await this.prisma.review.updateMany({
            where: {
              ipAddress,
              createdAt: {
                gte: new Date(Date.now() - 86400000),
              },
            },
            data: { isVerified: false },
          });

          // Cập nhật lại điểm đánh giá cho các phòng bị ảnh hưởng
          const uniqueRoomIds = Array.from(
            new Set(reviewsToInvalidate.map((r) => r.roomId)),
          );
          await Promise.all(
            uniqueRoomIds.map((rId) => recalculateRoomRating(this.prisma, rId)),
          );
        }
      }

      throw new BadRequestException(
        'Đánh giá bị từ chối vì có dấu hiệu không hợp lệ',
      );
    }

    // Gửi thông báo cảnh báo cho người dùng khi review bị gắn cờ nghi ngờ (chờ kiểm duyệt)
    if (fraudResult.action === 'flag') {
      await this.notificationsService.create({
        userId: reviewerId,
        type: NotificationType.REVIEW_FLAGGED_FRAUD,
        title: 'Đánh giá đang chờ kiểm duyệt',
        content: `Đánh giá của bạn trên phòng "${room.title}" đang được kiểm duyệt và sẽ hiển thị sau khi được xác nhận.`,
        link: `/rooms/${roomId}`,
      });
    }

    // REQ: BR-TRUST-001…003, LC-007 — mức "đã thuê" suy từ hợp đồng, không
    // phải `true` mặc định. Có hội thoại chỉ đủ mức 1 (`CONTACTED`), và mức 1
    // KHÔNG được gắn huy hiệu "đã thuê".
    const lease = await findLeaseForReview(this.prisma, {
      roomId,
      reviewerId,
      landlordId: room.ownerId,
    });
    const verification = verificationFromLease(lease);

    const review = await this.prisma.review.create({
      data: {
        roomId,
        reviewerId,
        rating: dto.rating,
        cleanRating: dto.cleanRating,
        securityRating: dto.securityRating,
        landlordRating: dto.landlordRating,
        locationRating: dto.locationRating,
        comment: dto.comment,
        isVerified: fraudResult.action === 'approve',
        rentalVerification: verification.level,
        landlordConfirmedAt: verification.landlordConfirmedAt,
        renterConfirmedAt: verification.renterConfirmedAt,
        ipAddress,
      },
      include: {
        reviewer: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    await recalculateRoomRating(this.prisma, roomId);

    // Gửi thông báo cho chủ phòng khi có đánh giá mới được xác nhận (chỉ khi review được approve)
    if (fraudResult.action === 'approve' && room.ownerId !== reviewerId) {
      await this.notificationsService.create({
        userId: room.ownerId,
        type: NotificationType.NEW_REVIEW,
        title: 'Đánh giá mới',
        content: `Phòng "${room.title}" vừa nhận được một đánh giá mới ${dto.rating} sao.`,
        link: `/rooms/${roomId}`,
      });
    }

    if (dto.comment)
      this.analyzeSentiment(review.id, dto.comment).catch(console.error);

    return {
      ...review,
      fraudScore: fraudResult.score,
      isFlagged: fraudResult.action === 'flag',
    };
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateReviewDto,
    ipAddress?: string,
  ) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');

    if (review.reviewerId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa đánh giá này');
    }

    const fraudResult = await this.fakeReviewService.analyze(
      userId,
      review.roomId,
      dto.rating ?? review.rating,
      dto.comment ?? review.comment ?? '',
      review.createdAt,
      ipAddress || review.ipAddress || undefined,
    );

    if (fraudResult.action === 'reject') {
      const targetIp = ipAddress || review.ipAddress;
      if (targetIp) {
        const reviewsToInvalidate = await this.prisma.review.findMany({
          where: {
            ipAddress: targetIp,
            isVerified: true,
            createdAt: {
              gte: new Date(Date.now() - 86400000),
            },
          },
          select: { roomId: true },
        });

        if (reviewsToInvalidate.length > 0) {
          await this.prisma.review.updateMany({
            where: {
              ipAddress: targetIp,
              createdAt: {
                gte: new Date(Date.now() - 86400000),
              },
            },
            data: { isVerified: false },
          });

          const uniqueRoomIds = Array.from(
            new Set(reviewsToInvalidate.map((r) => r.roomId)),
          );
          await Promise.all(
            uniqueRoomIds.map((rId) => recalculateRoomRating(this.prisma, rId)),
          );
        }
      }

      throw new BadRequestException(
        'Chỉnh sửa bị từ chối vì có dấu hiệu không hợp lệ',
      );
    }

    const updated = await this.prisma.review.update({
      where: { id },
      data: {
        ...dto,
        isVerified: fraudResult.action === 'approve',
        ...(ipAddress && { ipAddress }),
      },
      include: {
        reviewer: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    await recalculateRoomRating(this.prisma, review.roomId);

    if (dto.comment) {
      this.analyzeSentiment(review.id, dto.comment).catch(console.error);
    }

    return updated;
  }

  async remove(
    id: string,
    userId: string,
    user: { role?: string | null; capabilities?: string[] | null },
  ) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');

    // REQ: `ADR-011` (xoá đánh giá người khác cần năng lực kiểm duyệt)
    const canModerate = can(user, CAPABILITIES.REVIEW_MODERATE);
    if (!canModerate && review.reviewerId !== userId)
      throw new ForbiddenException('Cannot delete this review');

    await this.prisma.review.delete({ where: { id } });

    await recalculateRoomRating(this.prisma, review.roomId);

    return { message: 'Review deleted successfully' };
  }

  /**
   * Một bên tự xác nhận đã thuê (`FR-TRUST-002`).
   *
   * Chỉ chủ phòng của phòng hoặc chính người viết đánh giá được xác nhận —
   * người ngoài xác nhận hộ thì huy hiệu mất nghĩa.
   *
   * `BR-TRUST-003`: đánh giá đã bị thu hồi thì không tự nâng lại (xem
   * `raiseVerification`).
   */
  async confirmRental(id: string, userId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: { room: { select: { ownerId: true } } },
    });
    if (!review) throw new NotFoundException('Review not found');

    const isLandlord = review.room.ownerId === userId;
    const isReviewer = review.reviewerId === userId;
    if (!isLandlord && !isReviewer) {
      throw new ForbiddenException(
        'Chỉ chủ phòng hoặc người viết đánh giá được xác nhận đã thuê',
      );
    }

    const next = raiseVerification({
      current: review.rentalVerification,
      byLandlord: isLandlord,
      landlordConfirmedAt: review.landlordConfirmedAt,
      renterConfirmedAt: review.renterConfirmedAt,
      revokedAt: review.revokedAt,
      now: new Date(),
    });

    return this.prisma.review.update({
      where: { id },
      data: {
        rentalVerification: next.level,
        landlordConfirmedAt: next.landlordConfirmedAt,
        renterConfirmedAt: next.renterConfirmedAt,
      },
    });
  }

  /**
   * Thu hồi trạng thái xác minh đã thuê (`BR-TRUST-003`).
   *
   * Không xoá đánh giá và không xoá dòng — chỉ ghi mốc `revokedAt` + lý do, để
   * còn vết đối chiếu. Cần năng lực kiểm duyệt: đây là kết luận về hành vi của
   * người khác, không phải thao tác tự phục vụ.
   */
  async revokeRental(
    id: string,
    user: { role?: string | null; capabilities?: string[] | null },
    reason: string,
  ) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');

    if (!can(user, CAPABILITIES.REVIEW_MODERATE)) {
      throw new ForbiddenException(
        'Chỉ người có quyền kiểm duyệt được thu hồi xác minh',
      );
    }

    if (review.revokedAt !== null) {
      throw new BadRequestException('Xác minh của đánh giá này đã bị thu hồi');
    }

    return this.prisma.review.update({
      where: { id },
      data: { revokedAt: new Date(), revokedReason: reason.trim() },
    });
  }

  private async analyzeSentiment(reviewId: string, comment: string) {
    try {
      const prompt = `Phân tích cảm xúc của đánh giá phòng trọ sau và trả về 1 trong 3 từ: "positive", "negative", "neutral". Chỉ trả về 1 từ duy nhất, không giải thích.      
Đánh giá: "${comment}"`;

      const result = await this.aiService.generateText(prompt);
      const raw = result.trim().toLowerCase();

      // API-002: cột `sentiment` là enum `Sentiment`; giá trị lạ từ AI bị bỏ
      const sentiment = toSentiment(raw);
      if (sentiment) {
        await this.prisma.review.update({
          where: { id: reviewId },
          data: { sentiment },
        });
      }
    } catch (error) {
      // PIT-106: không nuốt im lặng, log có `reviewId` và mức `warn`
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Chấm cảm xúc lỗi cho đánh giá ${reviewId}: ${reason}`);
    }
  }
}

/** Đổi chuỗi AI trả về sang enum `Sentiment`, trả `null` nếu không khớp. */
function toSentiment(value: string): Sentiment | null {
  switch (value) {
    case 'positive':
      return Sentiment.positive;
    case 'negative':
      return Sentiment.negative;
    case 'neutral':
      return Sentiment.neutral;
    default:
      return null;
  }
}
