import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  blockUser,
  blockedUserIds,
  listMyBlocks,
  unblockUser,
} from './roommate-block';

/**
 * `BR-REC-002` — chặn người dùng, và gợi ý ở ghép phải ẩn **cả hai chiều** chặn.
 *
 * Lỗi hay gặp: chỉ lọc "người tôi chặn". Khi đó B vẫn thấy A trong danh sách của
 * B, và A vẫn thấy B — tức là chặn không có tác dụng trên đúng cái màn cần nó.
 */
describe('roommate-block (BR-REC-002)', () => {
  function makePrisma() {
    return {
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'b2' }) },
      userBlock: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest
          .fn()
          .mockImplementation(({ create }: { create: unknown }) =>
            Promise.resolve(create),
          ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as PrismaService;
  }

  // REQ: BR-REC-002 (gợi ý ẩn cả hai chiều)
  it('AC-REC-010: blockedUserIds gom CẢ người tôi chặn VÀ người đã chặn tôi', async () => {
    const prisma = makePrisma();
    const userBlock = (
      prisma as unknown as { userBlock: { findMany: jest.Mock } }
    ).userBlock;
    // Lần 1: tôi chặn b2. Lần 2: b3 chặn tôi.
    userBlock.findMany
      .mockResolvedValueOnce([{ blockedId: 'b2' }])
      .mockResolvedValueOnce([{ blockerId: 'b3' }]);

    const ids = await blockedUserIds(prisma, 'me');

    expect(ids.sort()).toEqual(['b2', 'b3']);
  });

  // Một người vừa chặn tôi vừa bị tôi chặn thì chỉ xuất hiện một lần
  it('AC-REC-011: chặn hai chiều không tạo id trùng', async () => {
    const prisma = makePrisma();
    const userBlock = (
      prisma as unknown as { userBlock: { findMany: jest.Mock } }
    ).userBlock;
    userBlock.findMany
      .mockResolvedValueOnce([{ blockedId: 'b2' }])
      .mockResolvedValueOnce([{ blockerId: 'b2' }]);

    const ids = await blockedUserIds(prisma, 'me');

    expect(ids).toEqual(['b2']);
  });

  it('AC-REC-012: chặn chính mình bị từ chối 400', async () => {
    const prisma = makePrisma();

    await expect(blockUser(prisma, 'me', 'me')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('AC-REC-013: chặn người không tồn tại trả 404', async () => {
    const prisma = makePrisma();
    (
      prisma as unknown as { user: { findUnique: jest.Mock } }
    ).user.findUnique.mockResolvedValue(null);

    await expect(blockUser(prisma, 'me', 'khong-co')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  // Bấm hai lần không tạo hai dòng — unique ở CSDL, upsert ở code
  it('AC-REC-014: chặn hai lần không tạo bản ghi thứ hai', async () => {
    const prisma = makePrisma();
    const userBlock = (
      prisma as unknown as { userBlock: { upsert: jest.Mock } }
    ).userBlock;

    await blockUser(prisma, 'me', 'b2');
    await blockUser(prisma, 'me', 'b2');

    const calls = userBlock.upsert.mock.calls as {
      where: { blockerId_blockedId: { blockerId: string; blockedId: string } };
    }[][];
    for (const call of calls) {
      expect(call[0].where.blockerId_blockedId).toEqual({
        blockerId: 'me',
        blockedId: 'b2',
      });
    }
  });

  it('AC-REC-015: bỏ chặn xoá đúng cặp, không xoá dòng khác', async () => {
    const prisma = makePrisma();
    const userBlock = (
      prisma as unknown as { userBlock: { deleteMany: jest.Mock } }
    ).userBlock;

    await unblockUser(prisma, 'me', 'b2');

    expect(userBlock.deleteMany).toHaveBeenCalledWith({
      where: { blockerId: 'me', blockedId: 'b2' },
    });
  });

  // Danh sách chỉ hiện chiều TÔI chặn — không lộ ai đã chặn tôi
  it('AC-REC-016: listMyBlocks chỉ trả chiều tôi chặn, không trả chiều ngược', async () => {
    const prisma = makePrisma();
    const userBlock = (
      prisma as unknown as { userBlock: { findMany: jest.Mock } }
    ).userBlock;
    userBlock.findMany.mockResolvedValue([]);

    await listMyBlocks(prisma, 'me');

    expect(userBlock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { blockerId: 'me' },
      }),
    );
  });
});
