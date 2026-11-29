/**
 * Khoảng cách giữa hai toạ độ — dùng chung cho `FR-SEARCH-001/002` và
 * `FR-UPLOAD-007`.
 *
 * **Vì sao tách file:** trước đây mỗi chỗ tự viết một bản haversine
 * (`neighborhood.service.ts`, `image-hash.ts`), và ba bản sao thì sẽ có ba kết
 * quả lệch nhau ở chỗ làm tròn — người dùng thấy "1,2 km" ở chỗ này và "1,3 km"
 * ở chỗ khác cho cùng hai điểm.
 */

/** Bán kính Trái Đất (km). */
const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Khoảng cách đường chim bay (km), làm tròn 2 chữ số thập phân.
 *
 * Công thức haversine: đủ chính xác cho khoảng cách trong thành phố (sai số dưới
 * 0,5% so với ellipsoid) mà không cần thêm gói.
 */
export function computeHaversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) *
      Math.cos(toRadians(b.lat)) *
      Math.sin(dLng / 2) ** 2;

  return Math.round(2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h)) * 100) / 100;
}
