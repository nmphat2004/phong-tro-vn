import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { RoomStatus } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_ROOM_IMAGES } from './rooms.image-select';
import { CreateRoomDto, SearchRoomDto, UpdateRoomDto } from './dto/room.dto';
import { FakeListingService } from '../fraud/fake-listing.service';
import { searchRooms } from './rooms.search';
import {
  changeOwnerRoomStatus,
  createRoom,
  removeRoom,
  updateRoom,
} from './rooms.write';
import { reportRoom } from './rooms.report';
import { getQuota } from './rooms.quota';
import { compareRooms } from './rooms.compare';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateMeterReadingInput,
  listMeterReadings,
  recordMeterReading,
} from './rooms.meter';

/**
 * Cửa vào nghiệp vụ phòng trọ. Phần tìm kiếm, ghi và báo cáo nằm ở file
 * cùng module (`rooms.search.ts`, `rooms.write.ts`, `rooms.report.ts`) theo
 * ENG-001; service này chỉ đọc chi tiết và gọi lại.
 */
@Injectable()
export class RoomsService {
  private readonly logger = new Logger(RoomsService.name);

  constructor(
    private prisma: PrismaService,
    private fakeListingService: FakeListingService,
    private notifications: NotificationsService,
  ) {}

  async create(ownerId: string, dto: CreateRoomDto) {
    return createRoom(this.prisma, this.fakeListingService, ownerId, dto);
  }

  async update(id: string, ownerId: string, dto: UpdateRoomDto) {
    return updateRoom(this.prisma, this.fakeListingService, id, ownerId, dto, {
      notifications: this.notifications,
      logger: this.logger,
    });
  }

  async remove(
    id: string,
    ownerId: string,
    user: { role?: string | null; capabilities?: string[] | null },
  ) {
    return removeRoom(this.prisma, id, ownerId, user);
  }

  async findAll(dto: SearchRoomDto) {
    return searchRooms(this.prisma, dto);
  }

  async reportRoom(
    roomId: string,
    reporterId: string,
    reporter: { role?: string | null; capabilities?: string[] | null },
    reason: string,
  ) {
    return reportRoom(this.prisma, roomId, reporterId, reporter, reason);
  }

  // REQ: BR-ROOM-005 (chủ phòng đổi trạng thái theo bảng chuyển đã chốt)
  async changeStatus(id: string, ownerId: string, status: RoomStatus) {
    // `ENG-030`: truyền `notifications` để báo người đã lưu tin khi tin hết
    return changeOwnerRoomStatus(
      this.prisma,
      id,
      ownerId,
      status,
      this.notifications,
    );
  }

  // REQ: FR-LEASE-003 (chủ phòng ghi chỉ số điện/nước theo tháng)
  async recordMeterReading(
    roomId: string,
    user: { id?: string; role?: string | null; capabilities?: string[] | null },
    input: CreateMeterReadingInput,
  ) {
    return recordMeterReading(this.prisma, roomId, user, input);
  }

  async listMeterReadings(
    roomId: string,
    user: { id?: string; role?: string | null; capabilities?: string[] | null },
  ) {
    return listMeterReadings(this.prisma, roomId, user);
  }

  // REQ: BR-ROOM-001 (chi tiết phòng công khai, đếm lượt xem)
  async findOne(id: string) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        images: PUBLIC_ROOM_IMAGES,
        amenities: { include: { amenity: true } },
        owner: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            avatarUrl: true,
            isVerified: true,
            createdAt: true,
          },
        },
        reviews: {
          include: {
            reviewer: {
              select: { id: true, fullName: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    // API-007: phòng đã xoá mềm coi như không tồn tại với người xem
    if (!room || room.deletedAt) throw new NotFoundException('Room not found');

    await this.prisma.room.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });

    return room;
  }

  // Danh sách của chủ phòng: ẩn phòng đã xoá mềm (API-007)
  async findByOwner(ownerId: string) {
    return this.prisma.room.findMany({
      where: { ownerId, deletedAt: null },
      include: {
        images: PUBLIC_ROOM_IMAGES,
        _count: { select: { reviews: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // REQ: FR-ROOM-011 (hạn mức tin theo mức xác minh, hiện trong /post)
  async getQuota(ownerId: string) {
    return getQuota(this.prisma, ownerId);
  }

  // REQ: FR-REC-009 (so sánh tối đa 4 phòng; BR-REC-005 báo rõ phòng nào mất)
  async compare(
    ids: string[],
    workplace: { lat: number | null; lng: number | null },
  ) {
    return compareRooms(this.prisma, ids, workplace);
  }

  async findAllAmenities() {
    return this.prisma.amenity.findMany({
      orderBy: { name: 'asc' },
    });
  }
}
