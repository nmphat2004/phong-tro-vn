import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReportStatus } from '@prisma/client';
import { FakeListingService } from '../fraud/fake-listing.service';
import { FakeReviewService } from '../fraud/fake-review.service';
import { FraudScoreService } from '../fraud/fraud-score.service';
import { recalculateRoomRating } from '../reviews/room-rating';
import { CAPABILITIES, can } from '../auth/capabilities';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private fakeListingService: FakeListingService,
    private fakeReviewService: FakeReviewService,
    private fraudScoreService: FraudScoreService,
    // `ENG-040`: cần xoá cache trạng thái tài khoản khi khoá/mở khoá
    private jwtStrategy: JwtStrategy,
  ) {}

  async getStats() {
    const [
      totalUsers,
      totalRooms,
      totalReviews,
      pendingReports,
      flaggedReviews,
    ] = await Promise.all([
      this.prisma.user.count({ where: { isDeleted: false } }),
      this.prisma.room.count(),
      this.prisma.review.count(),
      this.prisma.report.count({ where: { status: 'pending' } }),
      this.prisma.review.count({ where: { isVerified: false } }),
    ]);
    return {
      totalUsers,
      totalRooms,
      totalReviews,
      pendingReports,
      flaggedReviews,
    };
  }

  async getUsers(page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          phone: true,
          isDeleted: true,
          isVerified: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count(),
    ]);

    return {
      data: users,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Khoá / mở khoá tài khoản (`BR-ADMIN-002`, `BR-REC-002`).
   *
   * Ghi `bannedAt` chứ **không** ghi `isDeleted` nữa: `isDeleted` giờ chỉ còn
   * nghĩa "người dùng tự xoá tài khoản". Trước đây một cột mang hai nghĩa nên
   * không phân biệt được, và `BR-DATA-002` (giữ 12 tháng rồi ẩn danh) không áp
   * riêng được cho từng loại. Tài khoản bị khoá bị loại khỏi gợi ý ở ghép
   * (`roommate.ts` lọc `bannedAt: null`).
   */
  async toggleUserBan(id: string) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('User not found');

    // REQ: BR-ADMIN-002 + `ADR-011` (không khoá người có năng lực kiểm duyệt)
    if (can(target, CAPABILITIES.ROOM_MODERATE)) {
      throw new BadRequestException('Không thể khóa/mở khóa tài khoản Admin');
    }

    const isBanned = target.bannedAt !== null;

    const updated = await this.prisma.user.update({
      where: { id },
      data: isBanned
        ? { bannedAt: null, banReason: null }
        : { bannedAt: new Date(), banReason: 'Tạm khoá bởi quản trị viên' },
    });

    // `ENG-040`: xoá cache trạng thái để khoá/mở khoá có hiệu lực NGAY, không
    // chờ TTL 60 giây. Không có bước này thì người vừa bị khoá vẫn đăng tin
    // được thêm 1 phút — test E2E `AC-AUTH-047` phát hiện đúng lỗ đó.
    this.jwtStrategy.invalidate(id);

    return updated;
  }

  async toggleUserVerification(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.user.update({
      where: { id },
      data: { isVerified: !user.isVerified },
    });
  }

  async getRooms(page: number = 1, limit: number = 10, status?: string) {
    const skip = (page - 1) * limit;
    const where: any = {};
    if (status && status !== 'all') {
      where.status = status as any;
    }

    const [rooms, total] = await Promise.all([
      this.prisma.room.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          owner: { select: { fullName: true, email: true } },
          images: { where: { isPrimary: true }, take: 1 },
        },
      }),
      this.prisma.room.count({ where }),
    ]);

    // ENG-016: đọc kết quả chấm đã lưu thay vì chấm lại từng dòng mỗi lần mở
    // danh sách (trước đây 10 dòng = 60+ truy vấn cho một lần F5).
    const stored = await this.fraudScoreService.latestForRooms(
      rooms.map((room) => room.id),
    );
    const roomsWithFraud = rooms.map((room) => ({
      ...room,
      fraudResult: stored.get(room.id) ?? null,
    }));

    return {
      data: roomsWithFraud,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async changeRoomStatus(
    id: string,
    status: 'AVAILABLE' | 'HIDDEN' | 'PENDING' | 'RENTED',
  ) {
    return this.prisma.room.update({
      where: { id },
      data: { status },
    });
  }

  async removeRoom(id: string) {
    return this.prisma.room.delete({ where: { id } });
  }

  // Nút "chấm lại" theo yêu cầu của admin: chấm và lưu kết quả mới
  async analyzeRoomFraud(roomId: string) {
    return this.fraudScoreService.analyzeAndStoreRoom(roomId, false);
  }

  async getReviews(page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          reviewer: { select: { id: true, fullName: true, email: true } },
          room: { select: { id: true, title: true } },
        },
      }),
      this.prisma.review.count(),
    ]);

    // ENG-016: đọc kết quả chấm đã lưu thay vì chấm lại từng đánh giá
    const stored = await this.fraudScoreService.latestForReviews(
      reviews.map((review) => review.id),
    );
    const reviewsWithFraud = reviews.map((review) => ({
      ...review,
      fraudResult: stored.get(review.id) ?? null,
    }));

    return {
      data: reviewsWithFraud,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Nút "chấm lại" đánh giá: chấm và lưu kết quả mới
  async analyzeReviewFraud(reviewId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });
    if (!review) throw new NotFoundException('Review not found');

    return this.fraudScoreService.analyzeAndStoreReview({
      reviewId: review.id,
      reviewerId: review.reviewerId,
      roomId: review.roomId,
      rating: review.rating,
      comment: review.comment ?? '',
      createdAt: review.createdAt,
      ipAddress: review.ipAddress ?? undefined,
    });
  }

  async changeReviewStatus(id: string, isVerified: boolean) {
    const review = await this.prisma.review.update({
      where: { id },
      data: { isVerified },
    });
    await recalculateRoomRating(this.prisma, review.roomId);
    return review;
  }

  async removeReview(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException('Review not found');

    await this.prisma.review.delete({ where: { id } });
    await recalculateRoomRating(this.prisma, review.roomId);
    return { message: 'Review deleted successfully' };
  }

  // --- Reports Management ---
  async getReports(page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [reports, total] = await Promise.all([
      this.prisma.report.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          room: { select: { id: true, title: true } },
          reporter: { select: { id: true, fullName: true, email: true } },
        },
      }),
      this.prisma.report.count(),
    ]);

    return {
      data: reports,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // REQ: API-002 (cột `status` là enum `ReportStatus`)
  async updateReportStatus(id: string, status: ReportStatus) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');

    return this.prisma.report.update({
      where: { id },
      data: { status },
    });
  }
}
