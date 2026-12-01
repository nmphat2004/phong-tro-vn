import { PrismaService } from 'src/prisma/prisma.service';
import { notifySavedRoomRented } from './rooms.rented-notify';
import type { NotificationsService } from '../notifications/notifications.service';

/**
 * `ENG-030` / `FR-ROOM-008` — báo người đã lưu tin khi tin **đã cho thuê**.
 *
 * Vì sao cần: người bấm "Lưu tin" đang cân nhắc thuê. Không báo thì họ vẫn tưởng
 * còn và tiếp tục nhắn hỏi — chủ phòng phải trả lời "hết rồi" nhiều lần, và người
 * thuê mất niềm tin vào danh sách đã lưu.
 */
describe('notifySavedRoomRented (ENG-030)', () => {
  const room = { id: 'room-1', title: 'Phòng Quận 1' };

  function makePrisma(userIds: string[]) {
    return {
      savedRoom: {
        findMany: jest
          .fn()
          .mockResolvedValue(userIds.map((userId) => ({ userId }))),
      },
    } as unknown as PrismaService;
  }

  function makeNotifications() {
    return {
      create: jest.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;
  }

  it('AC-ROOM-060: báo cho mọi người đã lưu tin', async () => {
    const prisma = makePrisma(['u1', 'u2', 'u3']);
    const notifications = makeNotifications();

    const sent = await notifySavedRoomRented(prisma, notifications, room);

    expect(sent).toBe(3);
    const create = (notifications as unknown as { create: jest.Mock }).create;
    expect(create).toHaveBeenCalledTimes(3);
    const first = create.mock.calls[0][0] as {
      userId: string;
      type: string;
      link: string;
    };
    expect(first.userId).toBe('u1');
    // Link phải trỏ về đúng tin để người dùng bấm vào xem lại được
    expect(first.link).toBe('/rooms/room-1');
  });

  it('AC-ROOM-061: không ai lưu tin thì không gửi gì', async () => {
    const prisma = makePrisma([]);
    const notifications = makeNotifications();

    const sent = await notifySavedRoomRented(prisma, notifications, room);

    expect(sent).toBe(0);
    expect(
      (notifications as unknown as { create: jest.Mock }).create,
    ).not.toHaveBeenCalled();
  });

  /**
   * Một người lưu tin có dữ liệu hỏng không được làm chủ phòng không đánh dấu được
   * tin đã cho thuê — nên đổi trạng thái phải thành công dù gửi lỗi.
   */
  it('AC-ROOM-062: một người gửi lỗi thì những người khác vẫn nhận được', async () => {
    const prisma = makePrisma(['u1', 'u2']);
    const notifications = {
      create: jest
        .fn()
        .mockRejectedValueOnce(new Error('hỏng'))
        .mockResolvedValueOnce({}),
    } as unknown as NotificationsService;

    const sent = await notifySavedRoomRented(prisma, notifications, room);

    expect(sent).toBe(1);
  });

  it('AC-ROOM-063: không có dịch vụ thông báo thì bỏ qua, không ném lỗi', async () => {
    const prisma = makePrisma(['u1']);

    await expect(notifySavedRoomRented(prisma, null, room)).resolves.toBe(0);
  });
});
