import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { notifyDisputeResolved } from './disputes.notify';

/**
 * `FR-TRUST-001` / `BR-TRUST-009` — báo **cả hai bên** khi khiếu nại có kết luận.
 *
 * Trước đây `resolveDispute` chỉ đổi trạng thái và ghi nhật ký. Người mở khiếu
 * nại lẫn bên bị khiếu nại đều không nhận được gì, nên họ phải tự mở lại trang
 * để kiểm — có khi không bao giờ biết kết quả.
 */
describe('notifyDisputeResolved (FR-TRUST-001)', () => {
  function makePrisma(dispute: unknown) {
    return {
      dispute: { findUnique: jest.fn().mockResolvedValue(dispute) },
    } as unknown as PrismaService;
  }

  function makeNotifications() {
    return { create: jest.fn().mockResolvedValue({}) };
  }

  function created(notifications: { create: jest.Mock }) {
    return notifications.create.mock.calls.map(
      (call) =>
        call[0] as {
          userId: string;
          type: string;
          title: string;
          content: string;
        },
    );
  }

  // REQ: BR-TRUST-009 (báo cả hai bên, không im lặng)
  it('AC-TRUST-030: báo cả người mở lẫn bên bị khiếu nại', async () => {
    const prisma = makePrisma({
      id: 'd1',
      status: 'RESOLVED',
      resolution: 'Chủ phòng hoàn trả 5.000.000đ sau khi trừ sửa điều hoà.',
      openedById: 'renter1',
      againstUserId: 'landlord1',
      room: { title: 'Phòng Quận 1' },
    });
    const notifications = makeNotifications();

    await notifyDisputeResolved(
      prisma,
      notifications as unknown as NotificationsService,
      'd1',
    );

    const rows = created(notifications);
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.userId).sort()).toEqual([
      'landlord1',
      'renter1',
    ]);
    for (const row of rows) {
      expect(row.type).toBe('DISPUTE_RESOLVED');
      expect(row.content).toContain('5.000.000');
    }
  });

  // Cùng một kết luận nhưng câu chữ phải theo góc nhìn người nhận
  it('AC-TRUST-031: người mở và bên bị nhận câu khác nhau', async () => {
    const prisma = makePrisma({
      id: 'd1',
      status: 'RESOLVED',
      resolution: 'Chủ phòng hoàn trả 5.000.000đ sau khi trừ sửa điều hoà.',
      openedById: 'renter1',
      againstUserId: 'landlord1',
      room: null,
    });
    const notifications = makeNotifications();

    await notifyDisputeResolved(
      prisma,
      notifications as unknown as NotificationsService,
      'd1',
    );

    const rows = created(notifications);
    const forOpener = rows.find((row) => row.userId === 'renter1');
    const forAgainst = rows.find((row) => row.userId === 'landlord1');

    expect(forOpener?.title).toContain('của bạn');
    expect(forAgainst?.title).toContain('liên quan tới bạn');
    expect(forOpener?.title).not.toBe(forAgainst?.title);
  });

  it('AC-TRUST-032: khiếu nại bị bỏ thì vẫn báo, khác câu với khiếu nại được chấp nhận', async () => {
    const prisma = makePrisma({
      id: 'd1',
      status: 'DISMISSED',
      resolution: 'Không đủ căn cứ chứng minh chủ phòng giữ cọc.',
      openedById: 'renter1',
      againstUserId: 'landlord1',
      room: null,
    });
    const notifications = makeNotifications();

    await notifyDisputeResolved(
      prisma,
      notifications as unknown as NotificationsService,
      'd1',
    );

    const forOpener = created(notifications).find(
      (row) => row.userId === 'renter1',
    );
    expect(forOpener?.title).toContain('đã được xem xét');
    expect(forOpener?.content).toContain('bị bỏ');
  });

  // Không có bên bị (khiếu nại về tin không có chủ cụ thể) thì chỉ báo người mở
  it('AC-TRUST-033: thiếu bên bị khiếu nại thì chỉ gửi một thông báo', async () => {
    const prisma = makePrisma({
      id: 'd1',
      status: 'RESOLVED',
      resolution: 'Đã xử lý xong theo thoả thuận của các bên.',
      openedById: 'renter1',
      againstUserId: null,
      room: null,
    });
    const notifications = makeNotifications();

    await notifyDisputeResolved(
      prisma,
      notifications as unknown as NotificationsService,
      'd1',
    );

    expect(created(notifications)).toHaveLength(1);
  });

  // Kết luận đã ghi vào CSDL là sự thật; thông báo hỏng không được làm hỏng việc đó
  it('AC-TRUST-034: gửi thông báo lỗi thì nuốt lỗi, không ném ra ngoài', async () => {
    const prisma = makePrisma({
      id: 'd1',
      status: 'RESOLVED',
      resolution: 'Đã xử lý xong theo thoả thuận của các bên.',
      openedById: 'renter1',
      againstUserId: 'landlord1',
      room: null,
    });
    const notifications = {
      create: jest.fn().mockRejectedValue(new Error('CSDL lỗi')),
    };

    await expect(
      notifyDisputeResolved(
        prisma,
        notifications as unknown as NotificationsService,
        'd1',
      ),
    ).resolves.toBeUndefined();
  });

  it('AC-TRUST-035: không tìm thấy khiếu nại thì không gửi gì', async () => {
    const prisma = makePrisma(null);
    const notifications = makeNotifications();

    await notifyDisputeResolved(
      prisma,
      notifications as unknown as NotificationsService,
      'khong-co',
    );

    expect(notifications.create).not.toHaveBeenCalled();
  });
});
