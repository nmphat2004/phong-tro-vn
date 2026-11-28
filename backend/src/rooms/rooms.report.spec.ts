import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { reportRoom } from './rooms.report';

/**
 * API-005: `reports` có unique `(roomId, reporterId)` ở CSDL. Hai lần gửi song
 * song cùng lọt qua `findFirst`, request sau nhận `P2002` và phải thành lỗi
 * nghiệp vụ (`403` tiếng Việt) thay vì `500`.
 */
describe('reportRoom (API-005)', () => {
  const reporter = { role: 'RENTER' };

  function makePrisma(overrides: {
    room?: unknown;
    existing?: unknown;
    createError?: unknown;
  }) {
    const prisma = {
      room: { findUnique: jest.fn().mockResolvedValue(overrides.room) },
      report: {
        findFirst: jest.fn().mockResolvedValue(overrides.existing ?? null),
        create: overrides.createError
          ? jest.fn().mockRejectedValue(overrides.createError)
          : jest.fn().mockResolvedValue({ id: 'report1' }),
      },
    };
    return prisma as unknown as PrismaService & {
      report: { findFirst: jest.Mock; create: jest.Mock };
    };
  }

  const room = { id: 'room1', ownerId: 'owner1' };

  it('AC-REPORT-001: hai request song song — request sau nhận 403 chứ không 500', async () => {
    // `findFirst` trả null (cả hai cùng lọt), rồi `create` vi phạm unique
    const prisma = makePrisma({
      room,
      existing: null,
      createError: Object.assign(new Error('Unique constraint failed'), {
        code: 'P2002',
      }),
    });

    await expect(
      reportRoom(prisma, 'room1', 'renter1', reporter, 'tin giả'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lỗi CSDL khác P2002 vẫn ném nguyên, không nuốt', async () => {
    const prisma = makePrisma({
      room,
      createError: Object.assign(new Error('mất kết nối'), { code: 'P1001' }),
    });

    await expect(
      reportRoom(prisma, 'room1', 'renter1', reporter, 'tin giả'),
    ).rejects.toThrow('mất kết nối');
  });

  it('báo trùng đã phát hiện sớm bằng findFirst thì không gọi create', async () => {
    const prisma = makePrisma({ room, existing: { id: 'report-cu' } });

    await expect(
      reportRoom(prisma, 'room1', 'renter1', reporter, 'tin giả'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.report.create).not.toHaveBeenCalled();
  });

  // REQ: BR-ROOM-009 (chủ phòng không tự báo phòng mình)
  it('chủ phòng tự báo phòng mình thì Forbidden', async () => {
    const prisma = makePrisma({ room });

    await expect(
      reportRoom(prisma, 'room1', 'owner1', { role: 'LANDLORD' }, 'lý do'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('quản trị không báo cáo tin (năng lực room.report không có)', async () => {
    const prisma = makePrisma({ room });

    await expect(
      reportRoom(prisma, 'room1', 'admin1', { role: 'ADMIN' }, 'lý do'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('phòng không tồn tại thì NotFound', async () => {
    const prisma = makePrisma({ room: null });

    await expect(
      reportRoom(prisma, 'missing', 'renter1', reporter, 'lý do'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('báo cáo hợp lệ ghi trạng thái pending', async () => {
    const prisma = makePrisma({ room });

    await reportRoom(prisma, 'room1', 'renter1', reporter, 'tin giả');

    expect(prisma.report.create).toHaveBeenCalledWith({
      data: {
        roomId: 'room1',
        reporterId: 'renter1',
        reason: 'tin giả',
        status: 'pending',
      },
    });
  });
});
