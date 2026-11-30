import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import { recalculateRoomRating } from '../reviews/room-rating';

const logger = new Logger('DataReconcile');

/**
 * Dọn và đối soát dữ liệu dẫn xuất (`ENG-016`, `API-003`).
 *
 * Hai việc, cùng một lý do: có những con số **chép lại** từ dữ liệu khác
 * (`fraud_scores` từ điểm chấm, `Room.avgRating` từ các đánh giá). Bản sao thì
 * luôn có ngày lệch — do một đường code quên cập nhật, do giao dịch đứt giữa
 * chừng, hoặc do ai đó sửa CSDL trực tiếp. Không có job đối soát thì cái lệch
 * **không bao giờ** được phát hiện: người dùng thấy điểm uy tín sai mà không ai
 * biết là sai.
 */

/** Số ngày giữ lịch sử chấm gian lận. */
export const FRAUD_SCORE_RETENTION_DAYS = 180;

/**
 * Xoá kết quả chấm gian lận cũ hơn `retentionDays` (`ENG-016`).
 *
 * **Vì sao phải dọn:** mỗi lần một tin được tạo/sửa là một dòng mới. Tin bị sửa
 * vài chục lần trong một năm sẽ có vài chục dòng, mà admin chỉ đọc **bản mới
 * nhất** (`FraudScoreService.latestForRooms`). Phần còn lại chỉ tốn chỗ và làm
 * chậm index.
 *
 * **Vì sao 180 ngày:** đủ dài để điều tra một khiếu nại cũ (khiếu nại giữ 12
 * tháng theo `LC-010`, nhưng bằng chứng chấm gian lận chỉ cần tới lúc kết luận
 * — và nếu vụ việc kéo dài quá 6 tháng thì đã có bản ghi khiếu nại riêng).
 */
export async function pruneFraudScores(
  prisma: PrismaService,
  retentionDays: number = FRAUD_SCORE_RETENTION_DAYS,
): Promise<{ deleted: number }> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 3_600_000);

  try {
    const result = await prisma.fraudScore.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });
    if (result.count > 0) {
      logger.log(
        `Đã xoá ${result.count} dòng fraud_scores cũ hơn ${retentionDays} ngày`,
      );
    }
    return { deleted: result.count };
  } catch (error) {
    // Job đêm không được sập vì việc dọn dẹp
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Dọn fraud_scores lỗi: ${reason}`);
    return { deleted: 0 };
  }
}

/**
 * Đối soát `Room.avgRating` / `reviewCount` với bảng `reviews` (`API-003`).
 *
 * **Vì sao cần:** hai cột này là **bản sao** — nguồn sự thật là các dòng
 * `reviews`. `recalculateRoomRating()` giữ chúng đồng bộ khi có đánh giá
 * thêm/sửa/xoá, nhưng nếu một đường code quên gọi (hoặc giao dịch đứt giữa
 * chừng) thì con số sai **vĩnh viễn**: trang danh sách sắp xếp theo `avgRating`
 * sẽ xếp sai, và không ai biết.
 *
 * **Điều kiện đếm phải khớp `recalculateRoomRating`**: chỉ đánh giá
 * `isVerified: true`. Đếm tất cả sẽ đối soát ra "lệch" ở mọi tin có đánh giá
 * chưa xác thực, rồi ghi lại đúng bằng giá trị cũ — job chạy mãi mà không sửa
 * được gì, tệ hơn là không có job.
 *
 * **So cả số đếm và trung bình:** chỉ so số đếm thì bỏ sót trường hợp một đánh
 * giá bị sửa điểm (`rating` đổi nhưng số dòng không đổi).
 *
 * `limit` chặn số tin xử lý mỗi lượt để job không chạy quá lâu trên bảng lớn.
 */
export async function reconcileRoomRatings(
  prisma: PrismaService,
  options: { limit?: number } = {},
): Promise<{ checked: number; fixed: number }> {
  const limit = options.limit ?? 500;

  try {
    // Lấy kèm tổng hợp thật từ `reviews` để so trong một lượt, không N+1
    const rooms = await prisma.room.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        avgRating: true,
        reviewCount: true,
        reviews: { where: { isVerified: true }, select: { rating: true } },
      },
      take: limit,
    });

    let fixed = 0;
    for (const room of rooms) {
      const count = room.reviews.length;
      const actualAvg =
        count === 0
          ? 0
          : room.reviews.reduce((sum, review) => sum + review.rating, 0) /
            count;

      // `avgRating` lưu số thực; so với dung sai nhỏ để không sửa vì sai số dấu
      // phẩy động (ví dụ 4.666666666666667 vs 4.6666666666666671).
      const countWrong = count !== room.reviewCount;
      const avgWrong = Math.abs(actualAvg - Number(room.avgRating)) > 0.0001;

      if (!countWrong && !avgWrong) continue;

      await recalculateRoomRating(prisma, room.id);
      fixed += 1;
    }

    if (fixed > 0) {
      logger.warn(
        `Đối soát: ${fixed}/${rooms.length} tin có điểm đánh giá lệch — đã tính lại`,
      );
    }

    return { checked: rooms.length, fixed };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Đối soát avgRating lỗi: ${reason}`);
    return { checked: 0, fixed: 0 };
  }
}
