import { computeHaversineKm } from '../rooms/rooms.distance';

/**
 * Trường học gần một toạ độ (`FR-SEARCH-002`).
 *
 * **Bài toán:** phụ huynh và sinh viên tìm theo **trường**, không theo quận.
 * `neighborhood.service.ts` đã có POI trường nhưng chỉ dùng để chấm điểm.
 *
 * **`BR-SEARCH-003`: danh sách lấy từ OpenStreetMap, ghi nguồn rõ ràng.** Không
 * tự thêm trường do người dùng đề xuất — một trường không tồn tại sẽ làm sai cả
 * kết quả tìm lẫn chỉ số "gần trường".
 */

/** Ô lưới cache (~1 km). Nhiều lần tìm gần nhau dùng chung cache. */
export function gridKeyFor(lat: number, lng: number): string {
  return `${lat.toFixed(2)}:${lng.toFixed(2)}`;
}

/** Nguồn dữ liệu — bắt buộc hiển thị cùng danh sách (`BR-SEARCH-003`). */
export const SCHOOL_SOURCE = 'OpenStreetMap';

/** Bán kính mặc định khi tìm trường gần (mét). */
export const DEFAULT_SCHOOL_RADIUS_M = 2000;

/** Cache sống bao lâu. Trường học ít đổi, 30 ngày là dư. */
export const SCHOOL_CACHE_DAYS = 30;

export interface SchoolNearby {
  osmId: string;
  name: string;
  lat: number;
  lng: number;
  address: string | null;
  /** Khoảng cách đường chim bay tới toạ độ tìm (km). */
  distanceKm: number;
  /**
   * Thời gian đi bộ ước lượng (phút), tốc độ 5 km/h.
   *
   * `BR-SEARCH-001` áp dụng cho cả số này: đây là **ước lượng theo đường chim
   * bay**, đường thật dài hơn.
   */
  walkMinutes: number;
}

/** Tốc độ đi bộ (km/h) — người lớn đi bộ thường 4,5–5,5 km/h. */
export const WALK_SPEED_KMH = 5;

/**
 * Ảnh chụp một trường kèm khoảng cách. Hàm thuần, test được.
 *
 * Trả `null` nếu thiếu toạ độ — **không đoán** toạ độ.
 */
export function toNearby(
  school: {
    osmId: string;
    name: string;
    lat: number;
    lng: number;
    address: string | null;
  },
  origin: { lat: number | null; lng: number | null },
): SchoolNearby | null {
  if (origin.lat === null || origin.lng === null) return null;

  const distanceKm = computeHaversineKm(
    { lat: origin.lat, lng: origin.lng },
    { lat: school.lat, lng: school.lng },
  );

  return {
    ...school,
    distanceKm,
    // Ít nhất 1 phút: trường ngay cạnh không phải "0 phút đi bộ"
    walkMinutes: Math.max(1, Math.round((distanceKm / WALK_SPEED_KMH) * 60)),
  };
}

/**
 * Sắp trường theo khoảng cách và cắt lấy `limit`.
 *
 * Sắp ở đây thay vì ở SQL vì khoảng cách tính từ toạ độ **người dùng nhập**, không
 * phải cột trong bảng — không có chỉ mục nào dùng được.
 */
export function nearestSchools(
  schools: {
    osmId: string;
    name: string;
    lat: number;
    lng: number;
    address: string | null;
  }[],
  origin: { lat: number | null; lng: number | null },
  limit = 10,
): SchoolNearby[] {
  return schools
    .map((school) => toNearby(school, origin))
    .filter((school): school is SchoolNearby => school !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}
