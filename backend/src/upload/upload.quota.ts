import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';

const logger = new Logger('UploadQuota');

/**
 * Số ảnh một tài khoản được tải lên **mỗi ngày** (`ENG-041`).
 *
 * **Vì sao cần thêm giới hạn theo tài khoản:** hiện chỉ có `@Throttle` 20
 * request/phút **mỗi IP**. Giới hạn đó chặn một máy gửi dồn, nhưng không chặn được
 * một tài khoản dùng nhiều IP (mạng di động đổi IP liên tục, VPN) đẩy ảnh lên CDN
 * của dự án trong nhiều giờ. Băng thông và dung lượng CDN là tiền thật, và ảnh
 * người lạ nằm trên tên miền của mình là rủi ro nội dung.
 *
 * **Vì sao 100:** một tin tối đa 10 ảnh, hạn mức đăng tin cao nhất cho phép vài tin
 * mỗi ngày — 100 ảnh/ngày là dư cho người dùng thật, kể cả khi đăng lại ảnh cho
 * nhiều tin. Người dùng thật gần như không bao giờ chạm mức này.
 */
export const DAILY_UPLOAD_LIMIT = 100;

/** Mốc ngày theo **giờ Việt Nam**, không phải UTC. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Ngày (theo giờ Việt Nam) của một thời điểm, dạng `YYYY-MM-DD`.
 *
 * **Vì sao không dùng ngày UTC:** hạn mức "mỗi ngày" phải đổi lúc nửa đêm giờ Việt
 * Nam. Dùng ngày UTC thì hạn mức reset lúc 7 giờ sáng — người dùng đăng nhiều ảnh
 * buổi tối sẽ bị chặn giữa việc, rồi sáng hôm sau mới được đăng tiếp.
 */
export function vnDayKey(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export interface UploadQuotaResult {
  allowed: boolean;
  used: number;
  limit: number;
}

/**
 * Kiểm và **ghi nhận** số ảnh tải lên của một tài khoản trong ngày.
 *
 * Ghi nhận **trước** khi tải lên CDN: nếu tải lên lỗi giữa chừng thì người dùng mất
 * một phần hạn mức, nhưng đổi lại không ai vượt được hạn mức bằng cách làm request
 * hỏng liên tục. Nới theo hướng ngược lại là mở đường cho lạm dụng.
 *
 * Trả `allowed: false` khi vượt — chỗ gọi tự ném lỗi HTTP, hàm này không biết giao
 * thức.
 */
export async function consumeUploadQuota(
  prisma: PrismaService,
  userId: string,
  imageCount: number,
  now: Date = new Date(),
): Promise<UploadQuotaResult> {
  const day = vnDayKey(now);

  /**
   * `upsert` + `increment` để hai request đồng thời không cùng đọc một con số rồi
   * cùng ghi đè — dùng `findUnique` rồi `update` sẽ đếm thiếu khi chạy song song.
   */
  const row = await prisma.uploadUsage.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, count: imageCount },
    update: { count: { increment: imageCount } },
    select: { count: true },
  });

  const allowed = row.count <= DAILY_UPLOAD_LIMIT;
  if (!allowed) {
    logger.warn(
      `Tài khoản ${userId.slice(0, 8)} vượt hạn mức ảnh/ngày: ${row.count}/${DAILY_UPLOAD_LIMIT}`,
    );
  }

  return { allowed, used: row.count, limit: DAILY_UPLOAD_LIMIT };
}

/**
 * Số ảnh đã dùng hôm nay — cho web hiện "còn bao nhiêu" trước khi người dùng chọn.
 *
 * Không ghi gì, nên gọi được nhiều lần.
 */
export async function getUploadUsage(
  prisma: PrismaService,
  userId: string,
  now: Date = new Date(),
): Promise<UploadQuotaResult> {
  const day = vnDayKey(now);
  const row = await prisma.uploadUsage.findUnique({
    where: { userId_day: { userId, day } },
    select: { count: true },
  });
  const used = row?.count ?? 0;
  return {
    allowed: used < DAILY_UPLOAD_LIMIT,
    used,
    limit: DAILY_UPLOAD_LIMIT,
  };
}
