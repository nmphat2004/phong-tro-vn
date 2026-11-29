import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { CAPABILITIES, capabilitiesOf } from '../auth/capabilities';

const logger = new Logger('DisputeOverdueAlert');

/**
 * `BR-TRUST-007`: khiếu nại quá hạn 48 giờ phải **báo động nội bộ cho admin**.
 *
 * **Vì sao cần code, không chỉ là cờ trong danh sách:** trước đây quá hạn chỉ là
 * thuộc tính `overdue` trên hàng chờ `/admin/complaints` — nghĩa là admin phải
 * **tự mở trang** mới thấy. Cam kết 48 giờ với người dùng mà việc trễ chỉ hiện
 * khi có người tình cờ vào xem thì cam kết đó vô nghĩa.
 *
 * **Vì sao chạy trong job đêm, không phải cron riêng giờ:** thông báo cho admin
 * không cần đúng phút; gộp vào job đã có (`MaintenanceJob`) thì không phải thêm
 * một lịch chạy nữa để quên.
 *
 * **Vì sao không báo lại mỗi đêm:** một khiếu nại quá hạn 5 ngày sẽ tạo 5 thông
 * báo, và admin sẽ học cách bỏ qua chúng — đúng thứ cần tránh. Chỉ báo khi
 * **chưa từng** báo cho khiếu nại đó; báo lại thì phải do con người quyết.
 */

/** Loại thông báo dùng lại — cùng bản chất "máy báo admin có việc". */
const ALERT_TYPE = 'ROOM_PENDING_FRAUD' as const;

/** Tiền tố nội dung đánh dấu thông báo quá hạn, để nhận ra lần sau. */
export const OVERDUE_ALERT_MARK = '[quá hạn khiếu nại]';

export interface OverdueAlertResult {
  /** Số khiếu nại vừa được báo lần đầu. */
  alerted: number;
  /** Số khiếu nại đã báo trước đó nên bỏ qua. */
  skipped: number;
}

/**
 * Báo admin về các khiếu nại đã quá hạn 48 giờ.
 *
 * Người nhận là **admin** (có năng lực `REVIEW_MODERATE`) — cùng người xử lý
 * hàng chờ khiếu nại. Không gửi cho người mở khiếu nại: `BR-TRUST-007` nói báo
 * động **nội bộ**, và người dùng đã thấy hạn xử lý trên trang của họ.
 */
export async function alertOverdueDisputes(
  prisma: PrismaService,
  notifications: NotificationsService,
): Promise<OverdueAlertResult> {
  const now = new Date();

  try {
    // Chỉ khiếu nại còn mở: đã đóng thì quá hạn không còn nghĩa gì
    const overdue = await prisma.dispute.findMany({
      where: {
        status: { in: ['OPEN', 'IN_REVIEW'] },
        dueAt: { lt: now },
      },
      select: {
        id: true,
        category: true,
        dueAt: true,
        room: { select: { title: true } },
      },
      take: 200,
    });

    if (overdue.length === 0) return { alerted: 0, skipped: 0 };

    const admins = await prisma.user.findMany({
      where: { isDeleted: false, bannedAt: null },
      select: { id: true, role: true, capabilities: true },
    });

    const recipients = admins
      .filter((user) =>
        capabilitiesOf(user).includes(CAPABILITIES.REVIEW_MODERATE),
      )
      .map((user) => user.id);

    if (recipients.length === 0) {
      logger.warn('Không có admin nào để báo khiếu nại quá hạn');
      return { alerted: 0, skipped: overdue.length };
    }

    // Đã báo rồi thì thôi — tránh dội thông báo mỗi đêm
    const alreadySent = await prisma.notification.findMany({
      where: {
        userId: { in: recipients },
        type: ALERT_TYPE,
        content: { startsWith: OVERDUE_ALERT_MARK },
      },
      select: { content: true },
    });
    const sentIds = new Set(
      alreadySent
        .map((row) => row.content.split('\n')[0])
        .map((line) => line.replace(OVERDUE_ALERT_MARK, '').trim()),
    );

    let alerted = 0;
    let skipped = 0;

    for (const dispute of overdue) {
      if (sentIds.has(dispute.id)) {
        skipped += 1;
        continue;
      }

      const hoursLate = Math.floor(
        (now.getTime() - new Date(dispute.dueAt).getTime()) / 3_600_000,
      );
      const roomNote = dispute.room?.title
        ? ` (tin "${dispute.room.title}")`
        : '';

      for (const userId of recipients) {
        // Không có `try` riêng ở đây: `create` đã là một lời gọi đơn giản, và
        // một người nhận lỗi thì người còn lại vẫn phải nhận được.
        try {
          await notifications.create({
            userId,
            type: ALERT_TYPE,
            title: 'Khiếu nại quá hạn xử lý',
            content:
              `${OVERDUE_ALERT_MARK} ${dispute.id}\n` +
              `Khiếu nại (${dispute.category})${roomNote} đã quá hạn ` +
              `${hoursLate} giờ. Cam kết với người dùng là 48 giờ — hãy xử lý ` +
              'hoặc ghi lý do chậm.',
            link: '/admin/complaints',
          });
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          logger.warn(
            `Gửi cảnh báo quá hạn cho admin ${userId} lỗi: ${reason}`,
          );
        }
      }

      alerted += 1;
    }

    if (alerted > 0) {
      logger.warn(`${alerted} khiếu nại quá hạn 48 giờ đã báo cho admin`);
    }

    return { alerted, skipped };
  } catch (error) {
    // Job đêm không được sập vì việc phụ này
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Cảnh báo khiếu nại quá hạn lỗi: ${reason}`);
    return { alerted: 0, skipped: 0 };
  }
}
