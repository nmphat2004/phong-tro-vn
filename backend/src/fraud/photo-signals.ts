import { isPhotoFarFromRoom, type ImageExif } from '../upload/image-hash';
import { LISTING_WEIGHTS } from './fraud.config';

/**
 * Hai tín hiệu **EXIF của ảnh** trong chấm gian lận tin đăng (`FR-UPLOAD-007`,
 * `BR-FRAUD-010`).
 *
 * Tách khỏi `fake-listing.service.ts` vì: (1) file đó đã sát trần 500 dòng;
 * (2) hai luật này là hàm thuần trên dữ liệu ảnh, không cần Prisma — tách ra
 * thì test được từng luật mà không phải dựng mock truy vấn.
 */
export interface PhotoSignalsInput {
  /** Trạng thái EXIF của từng ảnh (đọc lúc upload, không đọc lại). */
  images: {
    exifMissing: boolean;
    /** Toạ độ GPS trong EXIF, `Decimal` từ Prisma — chỉ dùng nội bộ. */
    exifLat: { toNumber: () => number } | null;
    exifLng: { toNumber: () => number } | null;
  }[];
  /** Toạ độ tin đăng. */
  roomLat: number | null;
  roomLng: number | null;
}

export interface PhotoSignalsResult {
  /** Cộng vào tổng điểm gian lận. */
  score: number;
  /** Điểm từng luật, để admin đọc được vì sao bị trừ. */
  details: { exifMissing: number; photoFarFromRoom: number };
  reasons: string[];
}

/**
 * Chấm hai tín hiệu ảnh.
 *
 * `BR-FRAUD-008`: thiếu dữ liệu để chấm thì **0 điểm**, không coi là gian lận.
 * Không có ảnh nào → 0 (luật "không có ảnh" đã phạt ở nơi khác, phạt hai lần
 * là phạt oan).
 *
 * `BR-UPLOAD-001`: GPS đọc ở đây **chỉ** để so khoảng cách — hàm này trả điểm
 * và câu giải thích, **không** trả toạ độ ra ngoài.
 */
export function analyzePhotoSignals(
  input: PhotoSignalsInput,
): PhotoSignalsResult {
  const details = { exifMissing: 0, photoFarFromRoom: 0 };
  const reasons: string[] = [];

  if (input.images.length === 0) {
    return { score: 0, details, reasons };
  }

  // ── Luật 1: toàn bộ ảnh đều thiếu EXIF ──
  // Chỉ phạt khi KHÔNG ảnh nào có EXIF: một ảnh có EXIF là đủ chứng minh chủ
  // phòng có ảnh chụp thật, các ảnh còn lại có thể chỉ là ảnh cắt lại.
  const allMissing = input.images.every((image) => image.exifMissing);
  if (allMissing) {
    details.exifMissing = LISTING_WEIGHTS.exifMissing;
    reasons.push(
      'Không ảnh nào có EXIF — ảnh có thể chụp màn hình hoặc tải từ nơi khác',
    );
  }

  // ── Luật 2: có ảnh chụp cách địa chỉ tin quá xa ──
  if (input.roomLat !== null && input.roomLng !== null) {
    const farCount = input.images.filter((image) => {
      const exif = toExif(image);
      if (!exif) return false;
      return isPhotoFarFromRoom(exif, {
        lat: input.roomLat,
        lng: input.roomLng,
      });
    }).length;

    if (farCount > 0) {
      details.photoFarFromRoom = LISTING_WEIGHTS.photoFarFromRoom;
      reasons.push(
        `${farCount} ảnh chụp cách địa chỉ tin trên 50 km (nghi ảnh lấy từ nơi khác)`,
      );
    }
  }

  return {
    score: details.exifMissing + details.photoFarFromRoom,
    details,
    reasons,
  };
}

/** Đổi hai cột `Decimal` của Prisma sang `ImageExif`; thiếu toạ độ thì `null`. */
function toExif(image: PhotoSignalsInput['images'][number]): ImageExif | null {
  if (!image.exifLat || !image.exifLng) return null;
  return {
    takenAt: null,
    lat: image.exifLat.toNumber(),
    lng: image.exifLng.toNumber(),
    missing: image.exifMissing,
  };
}
