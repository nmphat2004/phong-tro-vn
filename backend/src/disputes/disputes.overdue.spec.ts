import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OVERDUE_ALERT_MARK, alertOverdueDisputes } from './disputes.overdue';

/**
 * `BR-TRUST-007` — khiếu nại quá hạn 48 giờ phải **báo động nội bộ cho admin**.
 *
 * Trước đây quá hạn chỉ là cờ `overdue` trong danh sách admin, nên cam kết 48
 * giờ chỉ được giữ nếu có người tình cờ mở trang xem.
 */
describe('alertOverdueDisputes (BR-TRUST-007)', () => {
  function makePrisma(options: {
    overdue?: unknown[];
    admins?: unknown[];
    sent?: { content: string }[];
  }) {
    return {
      dispute: {
        findMany: jest.fn().mockResolvedValue(options.overdue ?? []),
      },
      user: {
        findMany: jest.fn().mockResolvedValue(options.admins ?? []),
      },
      notification: {
        findMany: jest.fn().mockResolvedValue(options.sent ?? []),
      },
    } as unknown as PrismaService;
  }

  function makeNotifications() {
    return { create: jest.fn().mockResolvedValue({}) };
  }

  /** Admin thật — có năng lực kiểm duyệt ở cột `capabilities`. */
  const admin = {
    id: 'admin1',
    role: 'ADMIN',
    capabilities: ['review.moderate'],
  };

  const overdueDispute = {
    id: 'd1',
    category: 'DEPOSIT_NOT_RETURNED',
    // Quá hạn 10 giờ
    dueAt: new Date(Date.now() - 10 * 3_600_000),
    room: { title: 'Phòng Quận 1' },
  };

  // REQ: BR-TRUST-007 (quá hạn phải đến được người xử lý, không chỉ nằm trong danh sách)
  it('AC-TRUST-040: khiếu nại quá hạn tạo thông báo cho admin', async () => {
    const prisma = makePrisma({ overdue: [overdueDispute], admins: [admin] });
    const notifications = makeNotifications();

    const result = await alertOverdueDisputes(
      prisma,
      notifications as unknown as NotificationsService,
    );

    expect(result.alerted).toBe(1);
    expect(notifications.create).toHaveBeenCalledTimes(1);

    const call = notifications.create.mock.calls[0][0] as {
      userId: string;
      title: string;
      content: string;
      link: string;
    };
    expect(call.userId).toBe('admin1');
    expect(call.title).toContain('quá hạn');
    expect(call.content).toContain(OVERDUE_ALERT_MARK);
    expect(call.content).toContain('10 giờ');
    expect(call.link).toBe('/admin/complaints');
  });

  // Dội thông báo mỗi đêm thì admin sẽ học cách bỏ qua
  it('AC-TRUST-041: đã báo rồi thì KHÔNG báo lại', async () => {
    const prisma = makePrisma({
      overdue: [overdueDispute],
      admins: [admin],
      sent: [{ content: `${OVERDUE_ALERT_MARK} d1\nKhiếu nại đã quá hạn...` }],
    });
    const notifications = makeNotifications();

    const result = await alertOverdueDisputes(
      prisma,
      notifications as unknown as NotificationsService,
    );

    expect(result.alerted).toBe(0);
    expect(result.skipped).toBe(1);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('AC-TRUST-042: không có khiếu nại quá hạn thì không làm gì', async () => {
    const prisma = makePrisma({ overdue: [], admins: [admin] });
    const notifications = makeNotifications();

    const result = await alertOverdueDisputes(
      prisma,
      notifications as unknown as NotificationsService,
    );

    expect(result).toEqual({ alerted: 0, skipped: 0 });
    expect(notifications.create).not.toHaveBeenCalled();
  });

  // Người không có năng lực kiểm duyệt không nhận cảnh báo nội bộ
  it('AC-TRUST-043: chỉ gửi cho người có năng lực kiểm duyệt', async () => {
    const prisma = makePrisma({
      overdue: [overdueDispute],
      admins: [admin, { id: 'renter1', role: 'RENTER', capabilities: [] }],
    });
    const notifications = makeNotifications();

    await alertOverdueDisputes(
      prisma,
      notifications as unknown as NotificationsService,
    );

    expect(notifications.create).toHaveBeenCalledTimes(1);
    const call = notifications.create.mock.calls[0][0] as { userId: string };
    expect(call.userId).toBe('admin1');
  });

  it('AC-TRUST-044: không có admin nào thì không ném lỗi', async () => {
    const prisma = makePrisma({ overdue: [overdueDispute], admins: [] });
    const notifications = makeNotifications();

    const result = await alertOverdueDisputes(
      prisma,
      notifications as unknown as NotificationsService,
    );

    expect(result.alerted).toBe(0);
    expect(result.skipped).toBe(1);
  });

  // Job đêm không được sập vì việc phụ này
  it('AC-TRUST-045: CSDL lỗi thì nuốt lỗi, không ném ra job đêm', async () => {
    const prisma = {
      dispute: { findMany: jest.fn().mockRejectedValue(new Error('CSDL lỗi')) },
    } as unknown as PrismaService;
    const notifications = makeNotifications();

    await expect(
      alertOverdueDisputes(
        prisma,
        notifications as unknown as NotificationsService,
      ),
    ).resolves.toEqual({ alerted: 0, skipped: 0 });
  });
});
