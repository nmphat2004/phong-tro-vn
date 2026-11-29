import { Prisma } from '@prisma/client';
import { computeHaversineKm } from '../rooms/rooms.distance';

/**
 * Ước lượng thời gian đi làm (`FR-SEARCH-001`).
 *
 * **Bài toán:** người thuê làm ở Quận 1 nhưng tìm phòng theo giá, rồi phát hiện
 * đi làm 50 phút. Họ chỉ biết điều đó **sau khi** đã dọn vào.
 *
 * **`BR-SEARCH-001`: luôn ghi là ƯỚC LƯỢNG**, không phải giờ tàu/xe thật. Đây
 * là phép nhân khoảng cách chim bay với hệ số đường vòng — không phải chỉ đường
 * thật. Nói "22 phút" mà không có chữ "khoảng" là hứa điều hệ thống không biết.
 *
 * **`BR-SEARCH-002`: không gọi dịch vụ chỉ đường có phí** (`ADR-010`). Toàn bộ
 * tính ở đây dùng dữ liệu đã có, không gọi Google/Mapbox Directions.
 */

/** Hệ số đường vòng: đường thật dài hơn đường chim bay bao nhiêu lần. */
export const ROAD_FACTOR = 1.4;

/**
 * Tốc độ trung bình (km/h) theo khung giờ đi làm ở TP.HCM.
 *
 * Giờ cao điểm thấp hơn nhiều vì kẹt xe — dùng một tốc độ duy nhất sẽ khiến
 * người đi làm lúc 7h30 tin vào một con số lạc quan sai.
 */
export const SPEED_BY_PERIOD = {
  /** 6:30–9:00 và 16:30–19:00 — kẹt xe. */
  peak: 16,
  /** Ngoài giờ cao điểm. */
  offPeak: 26,
} as const;

export type TravelPeriod = 'peak' | 'offPeak';

/**
 * Xe máy là phương tiện chính ở Việt Nam — dùng cho ước lượng.
 *
 * Không ước lượng xe bus vì lịch trình thật phụ thuộc tuyến, và ước lượng bus
 * sai còn tệ hơn không ước lượng (người dùng sẽ tính sai giờ ra khỏi nhà).
 */
export interface CommuteEstimate {
  /** Khoảng cách đường chim bay (km). */
  straightKm: number;
  /** Khoảng cách ước lượng theo đường đi (km). */
  roadKm: number;
  /** Số phút ước lượng. */
  minutes: number;
  /** Luôn là `true` — web bắt buộc hiện chữ "khoảng" (`BR-SEARCH-001`). */
  isEstimate: true;
  /** Câu giải thích phương pháp, bắt buộc hiện cùng con số. */
  note: string;
}

/**
 * Giờ hiện tại có phải giờ cao điểm không (theo giờ Việt Nam).
 *
 * Đây là lúc **dự kiến đi**, không phải lúc xem tin — người dùng thường đi làm
 * buổi sáng, nên mặc định dùng khung cao điểm nếu không nói rõ.
 */
export function periodForHour(hour: number): TravelPeriod {
  const isMorningPeak = hour >= 6 && hour < 9;
  const isEveningPeak = hour >= 16 && hour < 19;
  return isMorningPeak || isEveningPeak ? 'peak' : 'offPeak';
}

/**
 * Ước lượng thời gian đi từ một phòng tới nơi làm.
 *
 * Trả `null` khi thiếu toạ độ: **không đoán** toạ độ, vì đoán ra một con số phút
 * sai còn tệ hơn không hiện gì.
 */
export function estimateCommute(
  room: { lat: number | null; lng: number | null },
  workplace: { lat: number | null; lng: number | null },
  period: TravelPeriod = 'peak',
): CommuteEstimate | null {
  if (room.lat === null || room.lng === null) return null;
  if (workplace.lat === null || workplace.lng === null) return null;

  const straightKm = computeHaversineKm(
    { lat: room.lat, lng: room.lng },
    { lat: workplace.lat, lng: workplace.lng },
  );

  const roadKm = straightKm * ROAD_FACTOR;
  const speed = SPEED_BY_PERIOD[period];
  // Ít nhất 1 phút: hai điểm cùng chỗ không phải "0 phút đi làm"
  const minutes = Math.max(1, Math.round((roadKm / speed) * 60));

  return {
    straightKm: Math.round(straightKm * 100) / 100,
    roadKm: Math.round(roadKm * 100) / 100,
    minutes,
    isEstimate: true,
    note:
      `Ước lượng cho xe máy lúc ${period === 'peak' ? 'giờ cao điểm' : 'ngoài giờ cao điểm'}, ` +
      `theo đường chim bay × ${ROAD_FACTOR} và tốc độ ${speed} km/h. ` +
      'Đây là ước lượng, không phải giờ đi thực tế.',
  };
}

/**
 * Lọc phòng theo thời gian đi làm tối đa (`maxCommute`, phút).
 *
 * Hàm thuần để test được; `rooms.search.ts` gọi nó sau khi có danh sách.
 */
export function withinCommute(
  room: { lat: number | null; lng: number | null },
  workplace: { lat: number | null; lng: number | null },
  maxMinutes: number,
  period: TravelPeriod = 'peak',
): boolean {
  const estimate = estimateCommute(room, workplace, period);
  // Không ước lượng được thì KHÔNG loại — loại oan tin không có toạ độ
  if (!estimate) return true;
  return estimate.minutes <= maxMinutes;
}

/** Dùng khi cần so sánh giá: `Prisma.Decimal` không tham gia tính khoảng cách. */
export type Coord = { lat: number | null; lng: number | null };

export function toCoord(value: {
  lat: Prisma.Decimal | number | null;
  lng: Prisma.Decimal | number | null;
}): Coord {
  const toNumber = (input: Prisma.Decimal | number | null): number | null => {
    if (input === null) return null;
    return typeof input === 'number' ? input : input.toNumber();
  };

  return { lat: toNumber(value.lat), lng: toNumber(value.lng) };
}
