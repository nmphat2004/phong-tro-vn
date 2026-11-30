import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

/**
 * Giới hạn cứng số tin đang hiển thị theo mức xác minh (`FR-ROOM-011`).
 *
 * `BR-ROOM-012`: tối đa **10** tin `AVAILABLE` với tài khoản đã xác minh, **3**
 * tin với tài khoản chưa xác minh; vượt thì trả `409`.
 *
 * Vì sao là giới hạn cứng chứ không chỉ phạt điểm: `fake-listing.service.ts`
 * trước đây chỉ **trừ điểm** khi chủ đăng dồn dập, tức là vẫn cho đăng — giao
 * diện lại ghi "Đăng tin miễn phí" không giới hạn. Người dùng hiểu là không hạn
 * mức, rồi bị gắn cờ gian lận mà không biết vì sao.
 */

/** Hạn mức theo mức xác minh (`BR-ROOM-012`). */
export const ROOM_QUOTA = {
  verified: 10,
  unverified: 3,
} as const;

/** Các trạng thái được tính vào hạn mức — chỉ tin **đang hiển thị**. */
export const QUOTA_COUNTED_STATUSES = ['AVAILABLE', 'PENDING'] as const;

export interface RoomQuota {
  used: number;
  limit: number;
  remaining: number;
  isVerified: boolean;
  verificationLevel: 'VERIFIED' | 'UNVERIFIED';
}

/** Hạn mức theo trạng thái xác minh của tài khoản. */
export function limitFor(isVerified: boolean): number {
  return isVerified ? ROOM_QUOTA.verified : ROOM_QUOTA.unverified;
}

/** Số tin còn đăng được; không âm. */
export function remainingOf(used: number, limit: number): number {
  return Math.max(0, limit - used);
}

/** Đã vượt hạn mức chưa. */
export function isOverQuota(used: number, limit: number): boolean {
  return used >= limit;
}

/**
 * Câu hướng dẫn khi bị chặn.
 *
 * Nói **cả hai** con số (đang dùng / hạn mức) và **cách tăng hạn mức**, vì
 * người dùng bị chặn mà không biết phải làm gì thì sẽ bỏ đi.
 */
export function quotaMessage(quota: RoomQuota): string {
  const guide = quota.isVerified
    ? 'Hãy ẩn hoặc đánh dấu đã cho thuê bớt tin cũ để đăng tin mới.'
    : // `ENG-023`: phải nói ĐÚNG kênh xác minh. Trước đây câu này ghi "xác minh
      // số điện thoại", nhưng hệ thống chỉ xác minh **email** — người dùng đi
      // tìm ô nhập số điện thoại mà không có, rồi bỏ cuộc với hạn mức 3 tin.
      'Xác minh email trong trang cá nhân (tab "Xác minh") để nâng hạn mức lên 10 tin, hoặc ẩn bớt tin cũ.';

  return (
    `Bạn đang có ${quota.used}/${quota.limit} tin hiển thị (hạn mức cho tài khoản ` +
    `${quota.isVerified ? 'đã xác minh' : 'chưa xác minh'}). ${guide}`
  );
}

/**
 * Đếm số tin đang tính vào hạn mức.
 *
 * Chỉ đếm tin **đang hiển thị** (`AVAILABLE`) và tin **chờ duyệt** (`PENDING`):
 * tin đã cho thuê, đang ẩn, hay đã xoá mềm không chiếm chỗ — nếu đếm cả chúng
 * thì chủ lâu năm sẽ bị chặn oan dù không còn tin nào đang chạy.
 */
export async function countUsedQuota(
  prisma: PrismaService,
  ownerId: string,
): Promise<number> {
  return prisma.room.count({
    where: {
      ownerId,
      deletedAt: null,
      status: { in: [...QUOTA_COUNTED_STATUSES] },
    },
  });
}

/** Hạn mức đầy đủ của một chủ phòng (`GET /rooms/quota`). */
export async function getQuota(
  prisma: PrismaService,
  ownerId: string,
): Promise<RoomQuota> {
  const [user, used] = await Promise.all([
    prisma.user.findUnique({
      where: { id: ownerId },
      select: { isVerified: true },
    }),
    countUsedQuota(prisma, ownerId),
  ]);

  const isVerified = user?.isVerified ?? false;
  const limit = limitFor(isVerified);

  return {
    used,
    limit,
    remaining: remainingOf(used, limit),
    isVerified,
    verificationLevel: isVerified ? 'VERIFIED' : 'UNVERIFIED',
  };
}

/**
 * Chặn tạo tin khi đã đủ hạn mức (`BR-ROOM-012`).
 *
 * Trả `409` (xung đột với trạng thái hiện tại) chứ không `403`: người dùng có
 * quyền đăng tin, chỉ là đã dùng hết chỗ. `403` sẽ khiến họ tưởng bị cấm.
 */
export async function assertCanCreateRoom(
  prisma: PrismaService,
  ownerId: string,
): Promise<void> {
  const quota = await getQuota(prisma, ownerId);

  if (isOverQuota(quota.used, quota.limit)) {
    throw new ConflictException(quotaMessage(quota));
  }
}

/**
 * Kiểm dữ liệu hạn mức tự nhất quán.
 *
 * Dùng trong test và để phát hiện cấu hình sai sớm: hạn mức đã xác minh phải
 * cao hơn chưa xác minh, nếu không thì việc xác minh chẳng đem lại gì.
 */
export function assertQuotaConfig(): void {
  if (ROOM_QUOTA.verified <= ROOM_QUOTA.unverified) {
    throw new BadRequestException(
      'Cấu hình hạn mức sai: tài khoản đã xác minh phải được nhiều tin hơn',
    );
  }
}
