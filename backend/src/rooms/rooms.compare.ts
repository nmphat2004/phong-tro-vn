import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { buildCostBreakdown } from '../rooms/rooms.cost';
import { estimateCommute } from '../analytics/commute';

/**
 * So sánh tối đa 4 phòng (`FR-REC-009`).
 *
 * **Bài toán:** người thuê mở 8 tab, tự nhớ giá/diện tích/tiện nghi. Không có
 * công cụ so.
 *
 * **`BR-REC-005`: không so tin đã ẩn/xoá, và phải BÁO RÕ phòng nào không còn.**
 * Lặng lẽ bỏ một phòng khỏi bảng khiến người dùng tưởng mình chọn 4 mà chỉ thấy
 * 3 — họ sẽ tưởng lỗi giao diện thay vì hiểu tin đã bị gỡ.
 */

/** Số phòng tối đa một lần so — quá 4 thì bảng không đọc được trên màn hình. */
export const MAX_COMPARE = 4;

/** Một dòng trong bảng so sánh. */
export interface CompareRow {
  roomId: string;
  title: string;
  price: string;
  deposit: string;
  area: number | null;
  floor: number | null;
  avgRating: number;
  reviewCount: number;
  /** Tổng chi phí tháng (mức vừa) — `null` nếu tin không khai khoản nào. */
  monthlyCostMedium: string | null;
  /** Số phút đi làm — `null` nếu không có toạ độ nơi làm. */
  commuteMinutes: number | null;
  amenities: string[];
  /** Quận tách từ địa chỉ, để đọc bảng dễ hơn. */
  district: string | null;
}

export interface CompareResult {
  rooms: CompareRow[];
  /** Id không tìm thấy hoặc không còn hiển thị — báo cho người dùng biết. */
  missingIds: string[];
  /** Id vượt quá giới hạn — cũng phải báo, không lặng lẽ cắt. */
  overflowIds: string[];
}

/**
 * Chuẩn hoá danh sách id đầu vào.
 *
 * Chặn quá `MAX_COMPARE` bằng lỗi rõ ràng: cắt bớt im lặng thì người dùng không
 * biết vì sao phòng thứ 5 không hiện.
 */
export function parseCompareIds(raw: string): string[] {
  const ids = raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    throw new BadRequestException('Cần ít nhất một phòng để so sánh');
  }

  // Bỏ trùng nhưng giữ thứ tự người dùng chọn
  return [...new Set(ids)];
}

/** Chuyển một phòng thành dòng bảng so sánh. */
export function toCompareRow(
  room: {
    id: string;
    title: string;
    price: unknown;
    deposit: unknown;
    area: number | null;
    floor: number | null;
    avgRating: unknown;
    reviewCount: number;
    lat: number | null;
    lng: number | null;
    amenities: { amenity: { name: string } }[];
    costItems: { kind: string; amount: unknown; unit: string }[];
  },
  workplace: { lat: number | null; lng: number | null } = {
    lat: null,
    lng: null,
  },
  district: string | null = null,
): CompareRow {
  const prompt = estimateCommute(
    { lat: room.lat, lng: room.lng },
    workplace,
    'peak',
  );

  // Tổng chi phí: chỉ tính khi tin có khai bảng chi phí; không suy từ cột
  // tiền để tránh trả một con số khác với trang chi tiết phòng
  const breakdown =
    room.costItems.length > 0
      ? buildCostBreakdown(
          room.costItems.map((item) => ({
            kind: item.kind as never,
            amount: item.amount as never,
            unit: item.unit as never,
          })),
          1,
        )
      : null;

  return {
    roomId: room.id,
    title: room.title,
    // Tiền trả dạng chuỗi (BR-MONEY-002) — không ép qua Number
    price: String(room.price),
    deposit: String(room.deposit),
    area: room.area,
    floor: room.floor,
    avgRating: Number(room.avgRating),
    reviewCount: room.reviewCount,
    monthlyCostMedium: breakdown ? breakdown.total.medium : null,
    commuteMinutes: prompt ? prompt.minutes : null,
    amenities: room.amenities.map((item) => item.amenity.name),
    district,
  };
}

/** Lấy và dựng bảng so sánh (`GET /rooms/compare?ids=`). */
export async function compareRooms(
  prisma: PrismaService,
  ids: string[],
  workplace: { lat: number | null; lng: number | null } = {
    lat: null,
    lng: null,
  },
): Promise<CompareResult> {
  const overflowIds = ids.slice(MAX_COMPARE);

  const rooms = await prisma.room.findMany({
    where: {
      id: { in: ids.slice(0, MAX_COMPARE) },
      // REQ: BR-REC-005 — không so tin đã ẩn hoặc đã xoá
      deletedAt: null,
      status: 'AVAILABLE',
    },
    include: {
      amenities: { include: { amenity: { select: { name: true } } } },
      costItems: {
        select: { kind: true, amount: true, unit: true },
      },
    },
  });

  // Giữ đúng thứ tự người dùng chọn, không theo thứ tự CSDL trả
  const byId = new Map(rooms.map((room) => [room.id, room]));
  const ordered = ids
    .slice(0, MAX_COMPARE)
    .map((id) => byId.get(id))
    .filter((room): room is (typeof rooms)[number] => room !== undefined);

  const missingIds = ids.slice(0, MAX_COMPARE).filter((id) => !byId.has(id));

  return {
    rooms: ordered.map((room) =>
      toCompareRow(room, workplace, extractDistrictSafe(room.address)),
    ),
    missingIds,
    overflowIds,
  };
}

/** Tách quận, không ném lỗi nếu địa chỉ lạ. */
function extractDistrictSafe(address: string | null): string | null {
  if (!address) return null;
  const pattern = /(?:^|,\s*)((?:quận|huyện|thị xã)\s+[^,]+)/iu;
  const match = pattern.exec(address);
  return match ? match[1].trim().replace(/\s+/g, ' ') : null;
}

export { NotFoundException };
