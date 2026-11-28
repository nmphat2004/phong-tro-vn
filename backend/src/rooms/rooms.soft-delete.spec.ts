import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { removeRoom } from './rooms.write';

/**
 * API-007: xoá tin là **xoá mềm** (`deletedAt`), giữ chứng từ khi khách khiếu
 * nại (`BR-ROOM-008`, `LC-011`).
 */
describe('removeRoom — xoá mềm (API-007)', () => {
  function makePrisma(room: unknown) {
    const prisma = {
      room: {
        findUnique: jest.fn().mockResolvedValue(room),
        update: jest.fn().mockResolvedValue({ id: 'room1' }),
        delete: jest.fn().mockResolvedValue({ id: 'room1' }),
      },
    };
    return prisma as unknown as PrismaService & {
      room: { update: jest.Mock; delete: jest.Mock };
    };
  }

  const activeRoom = { id: 'room1', ownerId: 'owner1', deletedAt: null };

  it('AC-ROOM-013: chủ xoá tin thì đặt deletedAt và ẩn, KHÔNG xoá cứng', async () => {
    const prisma = makePrisma(activeRoom);

    await removeRoom(prisma, 'room1', 'owner1', { role: 'LANDLORD' });

    expect(prisma.room.delete).not.toHaveBeenCalled();
    expect(prisma.room.update).toHaveBeenCalledWith({
      where: { id: 'room1' },
      data: { deletedAt: expect.any(Date) as unknown, status: 'HIDDEN' },
    });
  });

  it('quản trị xoá tin người khác cũng là xoá mềm', async () => {
    const prisma = makePrisma(activeRoom);

    await removeRoom(prisma, 'room1', 'admin1', { role: 'ADMIN' });

    expect(prisma.room.delete).not.toHaveBeenCalled();
    expect(prisma.room.update).toHaveBeenCalled();
  });

  it('người không phải chủ và không có năng lực thì Forbidden', async () => {
    const prisma = makePrisma(activeRoom);

    await expect(
      removeRoom(prisma, 'room1', 'nguoi-khac', { role: 'RENTER' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.room.update).not.toHaveBeenCalled();
  });

  it('tin đã xoá mềm coi như không tồn tại', async () => {
    const prisma = makePrisma({
      id: 'room1',
      ownerId: 'owner1',
      deletedAt: new Date(),
    });

    await expect(
      removeRoom(prisma, 'room1', 'owner1', { role: 'LANDLORD' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('tin không tồn tại thì NotFound', async () => {
    const prisma = makePrisma(null);

    await expect(
      removeRoom(prisma, 'x', 'owner1', { role: 'LANDLORD' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
