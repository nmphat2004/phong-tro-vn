import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';

/**
 * Báo cáo tin đăng xấu (ENG-001). Một người chỉ báo một phòng một lần
 * (BR-ROOM-009); chặn trùng ở ứng dụng, ràng buộc CSDL là việc API-005.
 *
 * Quyền kiểm bằng **năng lực** (`ADR-011`, `ENG-009`): người có năng lực kiểm
 * duyệt không báo cáo tin (họ xử lý báo cáo thay vì tạo báo cáo).
 */
export async function reportRoom(
  prisma: PrismaService,
  roomId: string,
  reporterId: string,
  reporter: { role?: string | null; capabilities?: string[] | null },
  reason: string,
) {
  // REQ: BR-ROOM-009 (quản trị không báo cáo tin; chỉ người có `room.report`)
  if (!can(reporter, CAPABILITIES.ROOM_REPORT)) {
    throw new ForbiddenException('Admin không thể báo cáo phòng');
  }

  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw new NotFoundException('Room not found');

  // Chủ trọ không được tự báo xấu phòng của mình
  if (room.ownerId === reporterId) {
    throw new ForbiddenException('Bạn không thể báo xấu phòng của chính mình');
  }

  // Kiểm trùng ở ứng dụng để trả lỗi sớm, nhưng ràng buộc CSDL mới là thứ chặn
  // thật khi hai lần gửi song song (API-005).
  const existing = await prisma.report.findFirst({
    where: { roomId, reporterId },
  });
  if (existing) {
    throw new ForbiddenException('Bạn đã báo cáo phòng này rồi');
  }

  try {
    return await prisma.report.create({
      data: {
        roomId,
        reporterId,
        reason,
        status: 'pending',
      },
    });
  } catch (error) {
    // P2002 = vi phạm unique `(roomId, reporterId)`: hai request song song cùng
    // lọt qua `findFirst`, request đến sau nhận lỗi này → đổi thành thông điệp
    // nghiệp vụ thay vì 500.
    if (isUniqueViolation(error)) {
      throw new ForbiddenException('Bạn đã báo cáo phòng này rồi');
    }
    throw error;
  }
}

/** Lỗi Prisma `P2002` (unique constraint) — kiểm không cần import `PrismaClient`. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
