import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { RoomStatus, Prisma } from '@prisma/client';
import { ROOM_STATUS_LABELS } from '@phongtro/shared-types';
import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_ROOM_IMAGES } from './rooms.image-select';
import { notifySavedRoomRented } from './rooms.rented-notify';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { FakeListingService } from '../fraud/fake-listing.service';
import { canOwnerChangeStatus } from './room-status';
import { assertCanCreateRoom } from './rooms.quota';
import { notifyPriceDrop } from './rooms.price-alert';
import type { NotificationsService } from '../notifications/notifications.service';
import { CAPABILITIES, can } from '../auth/capabilities';

const logger = new Logger('RoomsWrite');

/**
 * Chấm gian lận sau khi ghi tin. Lỗi ở bước này **không** chặn việc đăng tin
 * (người dùng đã ghi xong dữ liệu), nhưng phải để lại vết có `roomId` và mức
 * `warn` thay vì nuốt im lặng (`PIT-104`, `ENG-015`).
 *
 * `ENG-016`: chấm xong thì ghi `fraudAnalyzedAt`; chấm lỗi thì để `NULL` —
 * nhờ vậy biết tin nào chưa được chấm thay vì chấm lại toàn bộ.
 *
 * REQ: BR-ROOM-010 (đăng lại hay sửa tin phải chấm lại gian lận)
 */
async function analyzeRoomQuietly(
  prisma: PrismaService,
  fakeListingService: FakeListingService,
  roomId: string,
  action: 'create' | 'update',
): Promise<void> {
  try {
    const result = await fakeListingService.analyzeRoom(roomId);
    // ENG-016: lưu điểm để admin đọc lại, không phải chấm lại
    await prisma.fraudScore.create({
      data: {
        roomId,
        score: result.score,
        action: result.action,
        reasons: result.reasons,
        details: result.details,
      },
    });
    await prisma.room.update({
      where: { id: roomId },
      data: { fraudAnalyzedAt: new Date() },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Chấm gian lận lỗi khi ${action} tin ${roomId}: ${reason}`);
  }
}

/**
 * Ghi phòng: tạo, sửa, xoá (ENG-001). Chủ phòng không tự đổi trạng thái
 * (BR-ROOM-012) nên trường đó bị bóc khỏi DTO trước khi ghi.
 *
 * `FR-ROOM-011`: kiểm **hạn mức số tin** trước khi tạo (`BR-ROOM-012`) — đây là
 * giới hạn cứng, không phải chỉ trừ điểm gian lận như trước.
 */
export async function createRoom(
  prisma: PrismaService,
  fakeListingService: FakeListingService,
  ownerId: string,
  dto: CreateRoomDto,
) {
  // REQ: BR-ROOM-012 (tối đa 10 tin đã xác minh / 3 tin chưa xác minh)
  await assertCanCreateRoom(prisma, ownerId);

  const { lat, lng } = dto;

  const room = await prisma.room.create({
    data: {
      ownerId,
      title: dto.title,
      type: dto.type,
      price: dto.price,
      electricityCost: dto.electricityCost,
      waterCost: dto.waterCost,
      deposit: dto.deposit,
      minStay: dto.minStay ?? '',
      description: dto.description,
      address: dto.address,
      rule: dto.rule,
      lat,
      lng,
      area: dto.area,
      floor: dto.floor,
      images: dto.imageUrls
        ? {
            create: dto.imageUrls.map((url, index) => ({
              url,
              hash: dto.imageHashes?.[index] || null,
              // REQ: BR-FRAUD-011 (băm nội dung gốc mới dùng để phát hiện trùng)
              contentHash: dto.imageContentHashes?.[index] || null,
              // REQ: FR-UPLOAD-007, BR-FRAUD-010 (cờ thiếu EXIF — chỉ dùng nội bộ)
              exifMissing: dto.imageExifMissing?.[index] ?? false,
              isPrimary: url === dto.primaryImageUrl || index === 0,
            })),
          }
        : undefined,
      amenities: dto.amenityIds
        ? {
            create: dto.amenityIds.map((amenityId) => ({ amenityId })),
          }
        : undefined,
    },
    include: {
      images: PUBLIC_ROOM_IMAGES,
      amenities: { include: { amenity: true } },
      owner: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          avatarUrl: true,
        },
      },
    },
  });

  // Tự động phân tích tin đăng ảo ngay sau khi tạo
  await analyzeRoomQuietly(prisma, fakeListingService, room.id, 'create');

  // Lấy lại phòng đã được cập nhật trạng thái
  const updatedRoom = await prisma.room.findUnique({
    where: { id: room.id },
    include: {
      images: PUBLIC_ROOM_IMAGES,
      amenities: { include: { amenity: true } },
      owner: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          avatarUrl: true,
        },
      },
    },
  });

  return updatedRoom || room;
}

/**
 * Phụ thuộc phụ của `updateRoom`, gom lại để không vượt trần 5 tham số.
 *
 * `notifications` + `logger` phục vụ `FR-MONEY-002` (báo giảm giá); logger để
 * lỗi gửi thông báo còn vết mà **không** làm hỏng việc cập nhật tin.
 */
export interface UpdateRoomDeps {
  notifications: NotificationsService;
  logger: { warn: (message: string) => void };
}

export async function updateRoom(
  prisma: PrismaService,
  fakeListingService: FakeListingService,
  id: string,
  ownerId: string,
  dto: UpdateRoomDto,
  deps: UpdateRoomDeps,
) {
  // Chủ phòng không tự đặt trạng thái qua API sửa tin (BR-ROOM-004).
  // Đổi trạng thái đi qua `changeOwnerRoomStatus` để kiểm bảng chuyển (BR-ROOM-005).
  const { amenityIds, imageUrls, status: _status, ...rest } = dto;
  void _status;
  const { lat, lng } = rest;

  const room = await prisma.room.findUnique({ where: { id } });
  if (!room) throw new NotFoundException('Room not found');
  if (room.ownerId !== ownerId) throw new ForbiddenException('Not your room');

  const updatedRoom = await prisma.room.update({
    where: { id },
    data: {
      ...rest,
      lat,
      lng,
      amenities: amenityIds
        ? {
            deleteMany: {},
            create: amenityIds.map((amenityId) => ({
              amenityId,
            })),
          }
        : undefined,
      images: imageUrls
        ? {
            deleteMany: {},
            create: imageUrls.map((url, index) => ({
              url,
              hash: dto.imageHashes?.[index] || null,
              isPrimary: index === 0,
            })),
          }
        : undefined,
    },
    include: {
      images: PUBLIC_ROOM_IMAGES,
      amenities: { include: { amenity: true } },
    },
  });

  // Tự động phân tích lại tin đăng ảo sau khi chỉnh sửa
  await analyzeRoomQuietly(prisma, fakeListingService, id, 'update');

  // REQ: FR-MONEY-002 — chủ hạ giá thì báo cho người đã lưu tin. Chỉ báo khi
  // giảm từ 1% trở lên: sửa vài nghìn đồng không đáng đánh thức ai, và báo
  // những thay đổi đó sẽ làm người ta tắt thông báo rồi bỏ lỡ lần giảm thật.
  if (rest.price) {
    await notifyPriceDrop(prisma, deps.notifications, deps.logger, {
      roomId: id,
      roomTitle: room.title,
      oldPrice: room.price,
      newPrice: new Prisma.Decimal(rest.price),
    });
  }

  // Lấy lại phòng đã được cập nhật trạng thái
  const finalRoom = await prisma.room.findUnique({
    where: { id },
    include: {
      images: PUBLIC_ROOM_IMAGES,
      amenities: { include: { amenity: true } },
    },
  });

  return finalRoom || updatedRoom;
}

/**
 * "Xoá" tin là **xoá mềm** (API-007, `BR-ROOM-008`, `LC-011`): đặt `deletedAt`
 * và ẩn khỏi tìm kiếm, giữ nguyên đánh giá/hội thoại/báo cáo để còn chứng từ
 * khi khách khiếu nại. Xoá cứng chỉ nên làm sau thời hạn lưu trữ (`LC-010`).
 */
export async function removeRoom(
  prisma: PrismaService,
  id: string,
  ownerId: string,
  user: { role?: string | null; capabilities?: string[] | null },
) {
  const room = await prisma.room.findUnique({ where: { id } });
  if (!room) throw new NotFoundException('Room not found');
  if (room.deletedAt) {
    throw new NotFoundException('Room not found');
  }

  // REQ: `ADR-011` (xoá tin của người khác cần năng lực `room.delete_any`)
  const canDeleteAny =
    can(user, CAPABILITIES.ROOM_DELETE_ANY) ||
    can(user, CAPABILITIES.ROOM_MODERATE);
  if (!canDeleteAny && room.ownerId !== ownerId) {
    throw new ForbiddenException('Not your room');
  }

  await prisma.room.update({
    where: { id },
    data: { deletedAt: new Date(), status: RoomStatus.HIDDEN },
  });
  return { message: 'Room deleted successfully' };
}

/**
 * Chủ phòng đổi trạng thái tin của mình theo bảng chuyển đã chốt.
 *
 * REQ: BR-ROOM-005 (AVAILABLE ↔ HIDDEN, AVAILABLE → RENTED; RENTED → AVAILABLE
 * và mọi chuyển sang PENDING đều bị từ chối)
 */
export async function changeOwnerRoomStatus(
  prisma: PrismaService,
  id: string,
  ownerId: string,
  nextStatus: RoomStatus,
  /**
   * `ENG-030`: để báo người đã lưu tin khi tin chuyển sang ĐÃ CHO THUÊ.
   *
   * Tuỳ chọn để không phá chữ ký cũ (test và chỗ gọi khác vẫn chạy); khi không có
   * thì chỉ bỏ qua việc thông báo, việc đổi trạng thái vẫn đúng.
   */
  notifications?: NotificationsService | null,
) {
  const room = await prisma.room.findUnique({ where: { id } });
  if (!room) throw new NotFoundException('Room not found');
  if (room.ownerId !== ownerId) throw new ForbiddenException('Not your room');

  if (room.status === nextStatus) return room;

  if (!canOwnerChangeStatus(room.status, nextStatus)) {
    throw new BadRequestException(
      `Không thể chuyển tin từ "${ROOM_STATUS_LABELS[room.status]}" sang "${ROOM_STATUS_LABELS[nextStatus]}". Việc này cần quản trị viên duyệt.`,
    );
  }

  const updated = await prisma.room.update({
    where: { id },
    data: { status: nextStatus },
    include: {
      images: PUBLIC_ROOM_IMAGES,
      amenities: { include: { amenity: true } },
    },
  });

  /**
   * `ENG-030`: tin vừa hết, báo cho người đang cân nhắc.
   *
   * Chờ gửi xong mới trả về: nếu để chạy nền thì lỗi gửi không bao giờ được thấy
   * trong log của request này. Việc gửi đã tự nuốt lỗi bên trong nên không làm
   * hỏng việc đổi trạng thái.
   */
  if (nextStatus === 'RENTED') {
    await notifySavedRoomRented(prisma, notifications ?? null, {
      id: updated.id,
      title: updated.title,
    });
  }

  return updated;
}
