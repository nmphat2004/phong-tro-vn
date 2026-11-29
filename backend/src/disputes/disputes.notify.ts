import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';

const logger = new Logger('DisputeNotify');

/**
 * Báo **cả hai bên** khi khiếu nại có kết luận (`FR-TRUST-001`, `BR-TRUST-009`).
 *
 * **Vì sao cần:** `resolveDispute` chỉ đổi trạng thái và ghi nhật ký; người mở
 * khiếu nại và bên bị khiếu nại đều không nhận được gì. Họ phải tự mở lại trang
 * để kiểm — có khi không bao giờ biết kết quả. Cam kết 48 giờ chỉ có nghĩa nếu
 * hai bên được báo lúc nó kết thúc.
 *
 * **Báo cả bên thắng và bên thua.** Chỉ báo người thắng thì bên bị kết luận có
 * lỗi không biết mình bị ghi nhận gì — đó là cách chắc chắn nhất để họ khiếu nại
 * lại lần nữa.
 *
 * **Nội dung theo góc nhìn người nhận:** cùng một kết luận nhưng người mở đọc
 * "khiếu nại của bạn đã được xử lý", bên bị đọc "có kết luận về khiếu nại liên
 * quan tới bạn". Gửi một câu chung cho cả hai là nói với người dùng bằng giọng
 * của admin, không phải giọng của hệ thống nói với họ.
 *
 * **Không ném lỗi:** gửi thông báo hỏng không được làm hỏng việc đóng khiếu nại —
 * kết luận đã ghi vào CSDL là sự thật, thông báo chỉ là cách báo tin.
 */
export async function notifyDisputeResolved(
  prisma: PrismaService,
  notifications: NotificationsService,
  disputeId: string,
): Promise<void> {
  try {
    const dispute = await prisma.dispute.findUnique({
      where: { id: disputeId },
      select: {
        id: true,
        status: true,
        resolution: true,
        openedById: true,
        againstUserId: true,
        room: { select: { title: true } },
      },
    });

    if (!dispute) return;

    const isResolved = dispute.status === 'RESOLVED';
    const link = '/profile?tab=disputes';
    const roomNote = dispute.room?.title
      ? ` (tin "${dispute.room.title}")`
      : '';
    const outcomeWord = isResolved ? 'được chấp nhận' : 'bị bỏ';

    const recipients: { userId: string; title: string; content: string }[] = [];

    // Người mở khiếu nại: nói thẳng kết quả với họ
    if (dispute.openedById) {
      recipients.push({
        userId: dispute.openedById,
        title: isResolved
          ? 'Khiếu nại của bạn đã được xử lý'
          : 'Khiếu nại của bạn đã được xem xét',
        content: isResolved
          ? `Khiếu nại${roomNote} đã ${outcomeWord}. Kết luận: ${dispute.resolution ?? ''}`
          : `Khiếu nại${roomNote} đã ${outcomeWord} sau khi xem xét. Kết luận: ${dispute.resolution ?? ''}`,
      });
    }

    // Bên bị khiếu nại: họ có quyền biết mình bị ghi nhận gì. Không gửi cho
    // chính người mở khi họ cũng là bên bị (không xảy ra theo luật, nhưng chặn
    // để hai thông báo trùng không bao giờ xuất hiện).
    if (dispute.againstUserId && dispute.againstUserId !== dispute.openedById) {
      recipients.push({
        userId: dispute.againstUserId,
        title: 'Có kết luận về một khiếu nại liên quan tới bạn',
        content: `Khiếu nại${roomNote} đã ${outcomeWord}. Kết luận: ${dispute.resolution ?? ''}`,
      });
    }

    for (const recipient of recipients) {
      await notifications.create({
        userId: recipient.userId,
        type: 'DISPUTE_RESOLVED',
        title: recipient.title,
        content: recipient.content,
        link,
      });
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Gửi thông báo kết luận khiếu nại ${disputeId} lỗi: ${reason}`);
  }
}
