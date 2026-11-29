import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import { computeHaversineKm } from './rooms.distance';

/**
 * Lọc "gần trường" (`FR-SEARCH-002`, `ENG-033`).
 *
 * **Bài toán:** sinh viên chọn phòng theo trường, không theo quận. Trước đây
 * `GET /analytics/schools` đã trả trường gần một toạ độ, nhưng người tìm phòng
 * **không lọc được** danh sách tin theo trường — phải tự mở từng tin xem có gần
 * trường mình không.
 *
 * **Vì sao lọc sau khi lấy trang, không bằng SQL:** khoảng cách tính bằng
 * haversine trên `lat`/`lng`; Prisma không có hàm khoảng cách, mà `$queryRaw`
 * với công thức haversine thì khó đọc và khó test. Cùng cách đã dùng cho
 * `maxCommute` (`FR-SEARCH-001`), và cùng cách xử lý `meta.total`: nói rõ
 * `schoolFiltered: true` để web không hiện "trang 3/12" sai.
 */

/** Bán kính mặc định (km) khi người dùng chỉ chọn trường mà không chọn bán kính. */
export const DEFAULT_SCHOOL_RADIUS_KM = 3;

/** Bán kính tối đa — xa hơn thì "gần trường" mất nghĩa. */
export const MAX_SCHOOL_RADIUS_KM = 20;

export interface SchoolFilter {
  /** `osmId` của trường đã có trong cache `poi_schools`. */
  nearSchoolId: string;
  /** Bán kính km; `undefined` thì dùng mặc định. */
  schoolRadiusKm?: number;
}

export interface SchoolPoint {
  osmId: string;
  name: string;
  lat: number;
  lng: number;
}

/**
 * Đọc toạ độ trường từ cache. Không gọi mạng: `poi_schools` là cache do
 * `GET /analytics/schools` ghi sẵn (`BR-SEARCH-003`), và tìm kiếm công khai
 * **không** được gọi dịch vụ ngoài cho mỗi lần bấm lọc.
 *
 * Trường chưa có trong cache là lỗi của người gọi: web phải lấy `osmId` từ kết
 * quả `GET /analytics/schools` trước. Báo `400` kèm cách sửa thay vì lặng lẽ bỏ
 * bộ lọc — bỏ lọc mà không nói là cách tệ nhất để "không tìm thấy gì".
 */
export async function resolveSchool(
  prisma: PrismaService,
  osmId: string,
): Promise<SchoolPoint> {
  const school = await prisma.poiSchool.findUnique({
    where: { osmId },
    select: { osmId: true, name: true, lat: true, lng: true },
  });

  if (!school) {
    throw new BadRequestException(
      'Không tìm thấy trường này trong danh sách đã lưu. Hãy tìm trường bằng "Gần trường" trước rồi chọn lại.',
    );
  }

  return school;
}

/** Bán kính hợp lệ: mặc định 3 km, chặn trên 20 km, chặn số âm/không phải số. */
export function resolveRadius(radiusKm?: number): number {
  if (radiusKm === undefined) return DEFAULT_SCHOOL_RADIUS_KM;
  if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
    return DEFAULT_SCHOOL_RADIUS_KM;
  }
  return Math.min(radiusKm, MAX_SCHOOL_RADIUS_KM);
}

/** Khoảng cách (km) từ một phòng tới trường; `null` nếu tin thiếu toạ độ. */
export function schoolDistanceKm(
  room: { lat: number | null; lng: number | null },
  school: SchoolPoint,
): number | null {
  if (room.lat === null || room.lng === null) return null;
  return computeHaversineKm(
    { lat: room.lat, lng: room.lng },
    { lat: school.lat, lng: school.lng },
  );
}

/**
 * Phòng có nằm trong bán kính trường không.
 *
 * `BR-SEARCH-004`: tin **thiếu toạ độ** bị loại, không được coi là "gần trường".
 * Coi tin thiếu toạ độ là đạt là nói dối người dùng theo hướng có lợi cho tin
 * đăng — đúng kiểu lỗi mà bộ lọc này phải tránh.
 */
export function isNearSchool(
  room: { lat: number | null; lng: number | null },
  school: SchoolPoint,
  radiusKm: number,
): boolean {
  const km = schoolDistanceKm(room, school);
  if (km === null) return false;
  return km <= radiusKm;
}
