import { createHash } from 'node:crypto';
import exifr from 'exifr';

/** EXIF đọc được từ ảnh — chỉ phần cần cho `FR-UPLOAD-007`. */
export interface ImageExif {
  /** Thời điểm chụp, `null` nếu ảnh không có EXIF. */
  takenAt: Date | null;
  /** Toạ độ GPS lúc chụp, `null` nếu không có. */
  lat: number | null;
  lng: number | null;
  /** `true` = không đọc được EXIF — khả năng cao là ảnh chụp màn hình / tải về. */
  missing: boolean;
}

/**
 * Đọc EXIF của ảnh (`FR-UPLOAD-007`).
 *
 * **`BR-UPLOAD-001`: chỉ dùng NỘI BỘ.** Toạ độ GPS trong EXIF là vị trí nhà của
 * người dùng — tuyệt đối không trả ra API công khai, chỉ dùng để đối chiếu với
 * địa chỉ tin. Ảnh trên CDN đã bị `strip_metadata`.
 *
 * Ảnh chụp lại màn hình, ảnh tải từ trang web, ảnh cắt lại bằng công cụ online
 * **không có** EXIF — đó là tín hiệu gian lận mà `FR-UPLOAD-007` cần (`BR-FRAUD-010`).
 *
 * Không đọc được thì trả `missing: true` chứ **không ném lỗi**: ảnh hỏng EXIF
 * vẫn có thể là ảnh thật (một số điện thoại xoá EXIF khi chia sẻ).
 */
export async function readExif(buffer: Buffer): Promise<ImageExif> {
  try {
    const parsed = await exifr.parse(buffer, {
      pick: ['DateTimeOriginal', 'CreateDate', 'GPSLatitude', 'GPSLongitude'],
      gps: true,
    });

    if (!parsed) {
      return { takenAt: null, lat: null, lng: null, missing: true };
    }

    const takenAt =
      parsed.DateTimeOriginal instanceof Date
        ? parsed.DateTimeOriginal
        : parsed.CreateDate instanceof Date
          ? parsed.CreateDate
          : null;

    const lat = typeof parsed.latitude === 'number' ? parsed.latitude : null;
    const lng = typeof parsed.longitude === 'number' ? parsed.longitude : null;

    return {
      takenAt,
      lat,
      lng,
      // Chỉ có ngày chụp mà không có GPS vẫn là "có EXIF" — ảnh chụp thật
      // thường có ngày; ảnh chụp màn hình thì không có gì.
      missing: takenAt === null && lat === null,
    };
  } catch {
    // Ảnh không phải JPEG/HEIC hoặc EXIF hỏng — coi là thiếu, không chặn
    return { takenAt: null, lat: null, lng: null, missing: true };
  }
}

/** Khoảng cách (km) giữa hai toạ độ, công thức haversine. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;

  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 100) / 100;
}

/**
 * Ảnh chụp cách địa chỉ tin bao xa — tín hiệu gian lận (`FR-UPLOAD-007`).
 *
 * `BR-FRAUD-010`: ảnh chụp ở nơi khác hẳn địa chỉ tin là dấu hiệu ảnh lấy từ
 * nguồn khác. Ngưỡng 50 km vì người chụp có thể ở ngoại thành khi chụp, còn
 * ảnh lấy từ tỉnh khác thì thường cách hàng trăm km.
 */
export const MAX_PHOTO_DISTANCE_KM = 50;

export function isPhotoFarFromRoom(
  exif: ImageExif,
  room: { lat: number | null; lng: number | null },
): boolean {
  if (exif.lat === null || exif.lng === null) return false;
  if (room.lat === null || room.lng === null) return false;

  const km = distanceKm(
    { lat: exif.lat, lng: exif.lng },
    { lat: room.lat, lng: room.lng },
  );
  return km > MAX_PHOTO_DISTANCE_KM;
}

/**
 * Băm **nội dung gốc** của file ảnh (`BR-FRAUD-011`).
 *
 * Vì sao không dùng ETag của Cloudinary: ETag sinh trên bản **đã qua
 * transformation** (nén, cắt 1280×720), nên hai ảnh khác nhau cùng nội dung
 * gốc có thể ra ETag khác, còn ảnh bị cắt lại rồi tải lên thì ETag hoàn toàn
 * mới — tức là đúng kiểu lách trùng mà `FR-UPLOAD-007` cần chặn.
 *
 * Băm trên `buffer` gốc mà người dùng tải lên, **trước** khi nén. Cùng một file
 * → cùng hash, bất kể transformation làm gì.
 */
export function contentHash(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Đọc kích thước ảnh từ header, không giải mã toàn bộ.
 *
 * Dùng để chặn ảnh quá nhỏ (ảnh chụp màn hình icon, ảnh nhúng trong trang web)
 * mà không cần thêm thư viện xử lý ảnh. Hỗ trợ PNG và JPEG — hai định dạng
 * chiếm gần hết ảnh phòng trọ thực tế; định dạng khác trả `null` và bên gọi tự
 * quyết định.
 */
export function readImageSize(buffer: Buffer): {
  width: number;
  height: number;
  format: 'png' | 'jpeg';
} | null {
  // PNG: 8 byte signature rồi tới chunk IHDR (rộng/cao ở byte 16..24)
  if (
    buffer.length >= 24 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
      format: 'png',
    };
  }

  // JPEG: quét các marker tới SOFn (0xC0–0xCF, trừ C4/C8/CC)
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;

      if (isSof) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
          format: 'jpeg',
        };
      }

      // Nhảy qua đoạn dữ liệu của marker
      const segmentLength = buffer.readUInt16BE(offset + 2);
      if (segmentLength < 2) break;
      offset += 2 + segmentLength;
    }
  }

  return null;
}

/** Ảnh nhỏ hơn cạnh này thì gần như chắc chắn không phải ảnh chụp phòng. */
export const MIN_IMAGE_SIDE = 400;

/**
 * Ảnh có quá nhỏ để làm ảnh tin đăng không.
 *
 * `BR-UPLOAD-002`: ảnh phải đủ lớn để người xem đánh giá được phòng — ảnh chụp
 * màn hình icon hay ảnh nhúng trong trang web là dấu hiệu ảnh không có thật.
 * Không đọc được kích thước thì trả `false` (không chặn oan định dạng lạ).
 */
export function isTooSmall(buffer: Buffer): boolean {
  const size = readImageSize(buffer);
  if (!size) return false;
  return size.width < MIN_IMAGE_SIDE || size.height < MIN_IMAGE_SIDE;
}
