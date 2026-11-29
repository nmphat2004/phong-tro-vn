import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

/**
 * Chặn người dùng (`BR-REC-002`).
 *
 * **Bài toán:** gợi ý ở ghép là nơi người lạ nhìn thấy nhau. Không có cách chặn
 * thì người bị quấy rối chỉ còn cách tắt hồ sơ — tức là tự loại mình khỏi tính
 * năng vì hành vi của người khác.
 *
 * **Chặn là quan hệ có hướng nhưng phải ẩn hai chiều.** A chặn B không có nghĩa
 * B chặn A, nhưng nếu gợi ý chỉ lọc "người tôi chặn" thì B vẫn thấy A trong danh
 * sách của B, và A vẫn thấy B trong danh sách của A ở chiều ngược. Gợi ý là chỗ
 * **hai bên nhìn thấy nhau**, nên `blockedUserIds()` gom cả hai chiều.
 */

/**
 * Danh sách id người dùng mà `userId` **không được thấy trong gợi ý**.
 *
 * Gồm cả người họ đã chặn và người đã chặn họ — xem ghi chú đầu file.
 */
export async function blockedUserIds(
  prisma: PrismaService,
  userId: string,
): Promise<string[]> {
  const [sent, received] = await Promise.all([
    prisma.userBlock.findMany({
      where: { blockerId: userId },
      select: { blockedId: true },
    }),
    prisma.userBlock.findMany({
      where: { blockedId: userId },
      select: { blockerId: true },
    }),
  ]);

  return [
    ...new Set([
      ...sent.map((row) => row.blockedId),
      ...received.map((row) => row.blockerId),
    ]),
  ];
}

/** Chặn một người. Bấm hai lần không tạo hai dòng (unique ở CSDL). */
export async function blockUser(
  prisma: PrismaService,
  blockerId: string,
  blockedId: string,
  reason?: string,
) {
  if (blockerId === blockedId) {
    throw new BadRequestException('Không tự chặn chính mình');
  }

  const target = await prisma.user.findUnique({
    where: { id: blockedId },
    select: { id: true },
  });
  if (!target) throw new NotFoundException('Không tìm thấy người dùng');

  // Unique `(blockerId, blockedId)` là chốt cuối; `upsert` để bấm lại là vô hại
  // thay vì ném P2002 rồi hiện lỗi cho người dùng.
  return prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId, reason: reason ?? null },
    update: {},
  });
}

/**
 * Bỏ chặn. Xoá dòng thật vì bảng này không phải chứng từ nghiệp vụ — người dùng
 * bỏ chặn nghĩa là họ không muốn giữ lại dấu vết đó nữa.
 */
export async function unblockUser(
  prisma: PrismaService,
  blockerId: string,
  blockedId: string,
) {
  await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
  return { unblocked: true };
}

/** Danh sách người tôi đã chặn (chỉ chiều tôi → họ, để hiện trong hồ sơ). */
export async function listMyBlocks(prisma: PrismaService, userId: string) {
  const rows = await prisma.userBlock.findMany({
    where: { blockerId: userId },
    include: {
      blocked: { select: { id: true, fullName: true, avatarUrl: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((row) => ({
    blockedId: row.blockedId,
    fullName: row.blocked.fullName,
    avatarUrl: row.blocked.avatarUrl,
    reason: row.reason,
    createdAt: row.createdAt,
  }));
}
