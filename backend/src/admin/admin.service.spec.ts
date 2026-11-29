import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FakeListingService } from '../fraud/fake-listing.service';
import { FakeReviewService } from '../fraud/fake-review.service';
import { FraudScoreService } from '../fraud/fraud-score.service';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

/**
 * ENG-003: phủ unit test cho `AdminService` — chặn khoá admin, đổi trạng thái
 * tin, tính lại điểm sau khi duyệt/xoá đánh giá, xử lý báo cáo.
 */
describe('AdminService (ENG-003)', () => {
  let service: AdminService;
  let prisma: {
    user: {
      count: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
    room: { count: jest.Mock; findMany: jest.Mock; update: jest.Mock };
    review: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      aggregate: jest.Mock;
    };
    report: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let fakeListing: { analyzeRoom: jest.Mock };
  let fakeReview: { analyze: jest.Mock };
  let fraudScore: {
    latestForRooms: jest.Mock;
    latestForReviews: jest.Mock;
    analyzeAndStoreRoom: jest.Mock;
    analyzeAndStoreReview: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      user: {
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({ id: 'user1' }),
      },
      room: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({ id: 'room1' }),
      },
      review: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn().mockResolvedValue({}),
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: 4 },
          _count: { id: 1 },
        }),
      },
      report: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'report1' }),
      },
    };
    fakeListing = { analyzeRoom: jest.fn().mockResolvedValue({ score: 0 }) };
    fakeReview = { analyze: jest.fn().mockResolvedValue({ score: 0 }) };
    // ENG-016: danh sách đọc kết quả đã chấm thay vì chấm lại
    fraudScore = {
      latestForRooms: jest.fn().mockResolvedValue(new Map()),
      latestForReviews: jest.fn().mockResolvedValue(new Map()),
      analyzeAndStoreRoom: jest.fn(),
      analyzeAndStoreReview: jest.fn(),
    };

    service = new AdminService(
      prisma as unknown as PrismaService,
      fakeListing as unknown as FakeListingService,
      fakeReview as unknown as FakeReviewService,
      fraudScore as unknown as FraudScoreService,
      // `ENG-040`: AdminService gọi `invalidate()` khi khoá/mở khoá tài khoản
      { invalidate: jest.fn() } as unknown as JwtStrategy,
    );
  });

  describe('toggleUserBan', () => {
    // REQ: BR-ADMIN-002 (không khoá được tài khoản quản trị)
    it('AC-ADMIN-001: không cho khoá tài khoản ADMIN', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'admin1',
        role: 'ADMIN',
        isDeleted: false,
      });

      await expect(service.toggleUserBan('admin1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('người dùng không tồn tại thì NotFound', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.toggleUserBan('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    // REQ: BR-REC-002 (khoá/mở khoá dùng `bannedAt`, KHÔNG đụng `isDeleted`)
    it('AC-ADMIN-010: khoá người dùng thường thì ghi bannedAt, không đụng isDeleted', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        role: 'RENTER',
        bannedAt: null,
      });

      await service.toggleUserBan('user1');

      const call = prisma.user.update.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(call.data.bannedAt).toBeInstanceOf(Date);
      expect(call.data).not.toHaveProperty('isDeleted');
    });

    // REQ: ENG-040 (khoá phải có hiệu lực NGAY, không chờ cache 60 giây)
    it('AC-ADMIN-012: khoá tài khoản thì xoá cache trạng thái của người đó', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        role: 'RENTER',
        bannedAt: null,
      });

      const strategy = (
        service as unknown as { jwtStrategy: { invalidate: jest.Mock } }
      ).jwtStrategy;

      await service.toggleUserBan('user1');

      expect(strategy.invalidate).toHaveBeenCalledWith('user1');
    });

    it('AC-ADMIN-011: mở khoá thì xoá bannedAt và lý do', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user1',
        role: 'RENTER',
        bannedAt: new Date('2026-01-01T00:00:00Z'),
      });

      await service.toggleUserBan('user1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user1' },
        data: { bannedAt: null, banReason: null },
      });
    });
  });

  describe('changeRoomStatus', () => {
    // REQ: BR-ROOM-005 (chỉ admin đổi trạng thái tin)
    it('AC-ADMIN-002: ghi đúng trạng thái được yêu cầu', async () => {
      await service.changeRoomStatus('room1', 'HIDDEN');

      expect(prisma.room.update).toHaveBeenCalledWith({
        where: { id: 'room1' },
        data: { status: 'HIDDEN' },
      });
    });
  });

  describe('changeReviewStatus', () => {
    // REQ: BR-REVIEW-004 (duyệt đánh giá phải tính lại điểm phòng)
    it('AC-ADMIN-003: duyệt đánh giá thì tính lại điểm trung bình phòng', async () => {
      prisma.review.update.mockResolvedValue({
        id: 'review1',
        roomId: 'room1',
        isVerified: true,
      });

      await service.changeReviewStatus('review1', true);

      expect(prisma.review.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { roomId: 'room1', isVerified: true },
        }),
      );
      expect(prisma.room.update).toHaveBeenCalledWith({
        where: { id: 'room1' },
        data: { avgRating: 4, reviewCount: 1 },
      });
    });
  });

  describe('removeReview', () => {
    it('xoá đánh giá không tồn tại thì NotFound', async () => {
      prisma.review.findUnique.mockResolvedValue(null);

      await expect(service.removeReview('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.review.delete).not.toHaveBeenCalled();
    });

    it('xoá đánh giá rồi tính lại điểm phòng', async () => {
      prisma.review.findUnique.mockResolvedValue({
        id: 'review1',
        roomId: 'room1',
      });

      await service.removeReview('review1');

      expect(prisma.review.delete).toHaveBeenCalledWith({
        where: { id: 'review1' },
      });
      expect(prisma.room.update).toHaveBeenCalled();
    });
  });

  describe('updateReportStatus', () => {
    it('báo cáo không tồn tại thì NotFound', async () => {
      prisma.report.findUnique.mockResolvedValue(null);

      await expect(
        service.updateReportStatus('x', 'resolved'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('ghi trạng thái báo cáo mới', async () => {
      prisma.report.findUnique.mockResolvedValue({ id: 'report1' });

      await service.updateReportStatus('report1', 'resolved');

      expect(prisma.report.update).toHaveBeenCalledWith({
        where: { id: 'report1' },
        data: { status: 'resolved' },
      });
    });
  });

  describe('getRooms', () => {
    // REQ: ENG-016 (danh sách đọc kết quả đã chấm, một truy vấn cho cả trang)
    it('AC-ADMIN-004: đọc kết quả đã chấm, không chấm lại từng dòng', async () => {
      prisma.room.findMany.mockResolvedValue([{ id: 'room1' }]);
      fraudScore.latestForRooms.mockResolvedValue(
        new Map([
          ['room1', { score: 60, action: 'flag', reasons: [], details: {} }],
        ]),
      );

      const result = await service.getRooms(1, 10);

      expect(fakeListing.analyzeRoom).not.toHaveBeenCalled();
      expect(fraudScore.latestForRooms).toHaveBeenCalledWith(['room1']);
      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'room1',
          fraudResult: expect.objectContaining({ score: 60 }),
        }) as unknown,
      ]);
    });

    it('tin chưa chấm lần nào thì fraudResult null', async () => {
      prisma.room.findMany.mockResolvedValue([{ id: 'room1' }]);
      fraudScore.latestForRooms.mockResolvedValue(new Map());

      const result = await service.getRooms(1, 10);

      expect(result.data).toEqual([{ id: 'room1', fraudResult: null }]);
    });

    it('lọc theo trạng thái khi tham số khác all', async () => {
      await service.getRooms(1, 10, 'PENDING');

      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'PENDING' } }),
      );
    });

    it('tham số all thì không lọc trạng thái', async () => {
      await service.getRooms(1, 10, 'all');

      expect(prisma.room.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });
  });

  describe('getStats', () => {
    it('đếm người dùng chưa bị xoá và báo cáo đang chờ', async () => {
      prisma.user.count.mockResolvedValue(10);
      prisma.report.count.mockResolvedValue(3);

      const stats = await service.getStats();

      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { isDeleted: false },
      });
      expect(prisma.report.count).toHaveBeenCalledWith({
        where: { status: 'pending' },
      });
      expect(stats.totalUsers).toBe(10);
      expect(stats.pendingReports).toBe(3);
    });
  });
});
