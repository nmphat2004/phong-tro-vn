import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';

const logger = new Logger('RoomRentedNotify');

/**
 * Báo cho người đã lưu tin khi tin **đã cho thuê** (`ENG-030`, `FR-ROOM-008`).
 *
 * **Vì sao cần:** người dùng bấm "Lưu tin" nghĩa là họ đang cân nhắc thuê. Khi chủ
 * phòng đánh dấu đã cho thuê, nếu không báo thì họ vẫn tưởng còn và tiếp tục nhắn
 * hỏi — chủ phòng phải trả lời "hết rồi" nhiều lần, và người thuê mất niềm tin vào
 * danh sách đã lưu.
 *
 * **Vì sao gửi một lần, không lặp:** chuyển `AVAILABLE → RENTED` là chuyển một
 * chiều (bảng `BR-ROOM-005`: `RENTED → AVAILABLE` cần admin), nên mỗi tin chỉ báo
 * một lần. Không cần cột đánh dấu "đã báo" — trạng thái chính là dấu.
 *
 * **Không chặn việc đổi trạng thái nếu gửi lỗi:** đổi trạng thái là việc chính của
 * chủ phòng. Gửi thông báo lỗi thì ghi log, không ném ra — nếu không, một người
 * lưu tin có dữ liệu hỏng sẽ làm chủ phòng không đánh dấu được đã cho thuê.
 */
export async function notifySavedRoomRented(
  prisma: PrismaService,
  notifications: NotificationsService | null,
  room: { id: string; title: string },
): Promise<number> {
  if (!notifications) return 0;

  try {
    const saved = await prisma.savedRoom.findMany({
      where: { roomId: room.id },
      select: { userId: true },
    });

    if (saved.length === 0) return 0;

    // Gửi song song nhưng không `Promise.all` để một lỗi không chặn những người
    // còn lại — mỗi người là một thông báo độc lập.
    const results = await Promise.allSettled(
      saved.map((entry) =>
        notifications.create({
          userId: entry.userId,
          // Dùng `SAVED_ROOM` (đã có trong enum) thay vì thêm giá trị mới: thông
          // báo này nói về **tin đã lưu**, đúng nghĩa cũ, và tránh một migration
          // chỉ để thêm nhãn.
          type: 'SAVED_ROOM',
          title: 'Tin bạn lưu đã cho thuê',
          content:
            `Tin "${room.title}" bạn đã lưu vừa được đánh dấu **đã cho thuê**. ` +
            'Bạn có thể tìm phòng tương tự trong danh sách gợi ý.',
          link: `/rooms/${room.id}`,
        }),
      ),
    );

    const failed = results.filter(
      (result) => result.status === 'rejected',
    ).length;
    if (failed > 0) {
      logger.warn(
        `Không gửi được ${failed}/${saved.length} thông báo tin đã cho thuê`,
      );
    }
    return saved.length - failed;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Lỗi khi báo người đã lưu tin: ${reason}`);
    return 0;
  }
}
