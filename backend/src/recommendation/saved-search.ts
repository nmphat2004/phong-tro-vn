import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Lưu bộ lọc và cảnh báo phòng mới (`FR-REC-008`).
 *
 * **Bài toán:** người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng bị
 * người khác lấy trước — họ chỉ biết khi đã muộn.
 *
 * `BR-REC-003`: tối đa **một thông báo/ngày/bộ lọc**, gộp nhiều phòng. Báo riêng
 * từng phòng sẽ làm người ta tắt thông báo ngay ngày đầu, và rồi bỏ lỡ luôn.
 * `BR-REC-004`: chỉ báo tin **đã duyệt** (`AVAILABLE`), không báo `PENDING`.
 */

/** Số bộ lọc tối đa mỗi người — nhiều hơn thì không ai đọc hết thông báo. */
export const MAX_SAVED_SEARCHES = 20;

/** Không báo quá một lần trong khoảng này (`BR-REC-003`). */
export const NOTIFY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** Các trường bộ lọc được phép lưu — chặn lưu rác vào JSONB. */
export const ALLOWED_FILTER_KEYS = [
  'keyword',
  'minPrice',
  'maxPrice',
  'minArea',
  'maxArea',
  'minRating',
  'selectedDistrict',
  'amenities',
  'roomType',
  'sortBy',
  'workplaceLat',
  'workplaceLng',
  'maxCommute',
] as const;

/**
 * Lọc bộ lọc trước khi lưu.
 *
 * Chỉ giữ trường nằm trong danh sách trắng: `filters` là JSONB và nếu cho lưu
 * tuỳ ý thì sẽ có người nhét dữ liệu lạ vào, rồi job đọc lên và hỏng im lặng.
 */
export function sanitizeFilters(
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};

  for (const key of ALLOWED_FILTER_KEYS) {
    const value = raw[key];
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value) && value.length === 0) continue;
    clean[key] = value;
  }

  return clean;
}

/** Bộ lọc có đủ điều kiện để cảnh báo không — rỗng thì báo cái gì cũng đúng. */
export function isUsefulFilter(filters: Record<string, unknown>): boolean {
  return Object.keys(filters).length > 0;
}

/**
 * Bộ lọc có trùng với bộ đã lưu không (so theo JSON đã sắp khoá).
 *
 * Người dùng thường lưu lại cùng bộ lọc vì quên — trùng thì trả về bản cũ thay vì
 * tạo thêm, để không có hai cảnh báo giống nhau chạy song song.
 */
export function sameFiltiders(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  const sortKeys = (input: Record<string, unknown>) =>
    Object.keys(input)
      .sort()
      .map((key) => [key, input[key]]);

  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

/** Đã đủ thời gian chờ để báo lần nữa chưa (`BR-REC-003`). */
export function canNotifyNow(
  lastNotifiedAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (!lastNotifiedAt) return true;
  return now.getTime() - lastNotifiedAt.getTime() >= NOTIFY_COOLDOWN_MS;
}

/**
 * Câu thông báo gộp.
 *
 * `BR-REC-003`: **gộp** nhiều phòng vào một thông báo thay vì bắn từng cái. Nói
 * rõ số phòng và tên bộ lọc để người dùng biết mở cái gì.
 */
export function buildNotificationContent(
  searchName: string,
  roomCount: number,
): { title: string; content: string } {
  return {
    title:
      roomCount === 1
        ? `Có 1 phòng mới khớp "${searchName}"`
        : `Có ${roomCount} phòng mới khớp "${searchName}"`,
    content:
      roomCount === 1
        ? 'Một tin mới vừa được đăng và khớp bộ lọc bạn đã lưu.'
        : `${roomCount} tin mới vừa được đăng và khớp bộ lọc bạn đã lưu.`,
  };
}

/** Chuyển bộ lọc đã lưu thành điều kiện Prisma cho `Room`. */
export function filtersToWhere(
  filters: Record<string, unknown>,
): Prisma.RoomWhereInput {
  const where: Prisma.RoomWhereInput = {
    // REQ: BR-REC-004 — chỉ tin đã duyệt, không báo tin PENDING
    status: 'AVAILABLE',
    deletedAt: null,
  };

  const price: Prisma.DecimalFilter = {};
  if (typeof filters.minPrice === 'string') price.gte = filters.minPrice;
  if (typeof filters.maxPrice === 'string') price.lte = filters.maxPrice;
  if (Object.keys(price).length > 0) where.price = price;

  const area: Prisma.IntFilter = {};
  if (typeof filters.minArea === 'number') area.gte = filters.minArea;
  if (typeof filters.maxArea === 'number') area.lte = filters.maxArea;
  if (Object.keys(area).length > 0) where.area = area;

  if (typeof filters.minRating === 'number') {
    where.avgRating = { gte: filters.minRating };
  }

  if (typeof filters.roomType === 'string' && filters.roomType) {
    // `Room.type` là enum `RoomType`; giá trị lạ thì bỏ qua thay vì làm sập job
    const validTypes = [
      'room',
      'house',
      'shared',
      'apartment',
      'mini',
      'service',
    ];
    if (validTypes.includes(filters.roomType)) {
      where.type = filters.roomType as Prisma.RoomWhereInput['type'];
    }
  }

  const keyword =
    typeof filters.keyword === 'string' ? filters.keyword.trim() : '';
  const district =
    typeof filters.selectedDistrict === 'string'
      ? filters.selectedDistrict.trim()
      : '';

  const addressTerm = keyword || district;
  if (addressTerm) {
    where.address = { contains: addressTerm, mode: 'insensitive' };
  }

  if (Array.isArray(filters.amenities) && filters.amenities.length > 0) {
    where.amenities = {
      some: { amenityId: { in: filters.amenities as string[] } },
    };
  }

  return where;
}

/** Kiểm tên bộ lọc trước khi lưu. */
export function assertSearchName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new BadRequestException('Cần đặt tên cho bộ lọc để dễ tìm lại');
  }
  if (trimmed.length > 60) {
    throw new BadRequestException('Tên bộ lọc tối đa 60 ký tự');
  }
  return trimmed;
}
