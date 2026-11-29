import { LISTING_WEIGHTS } from './fraud.config';
import { analyzePhotoSignals, type PhotoSignalsInput } from './photo-signals';

/**
 * `FR-UPLOAD-007` / `BR-FRAUD-010` / `ENG-024` — hai tín hiệu EXIF trong điểm
 * gian lận tin đăng.
 *
 * Trước đây `readExif()` đã đọc và `isPhotoFarFromRoom()` đã viết nhưng **không
 * được nối vào điểm**, nên cả tính năng là code chết: ảnh chụp màn hình và ảnh
 * lấy từ tỉnh khác đều qua máy như ảnh thật.
 */
describe('analyzePhotoSignals (ENG-024)', () => {
  /** `Decimal` giả của Prisma — chỉ cần `toNumber()`. */
  const dec = (value: number) => ({ toNumber: () => value });

  /** Ảnh có EXIF và GPS tại toạ độ cho trước. */
  function withGps(lat: number, lng: number) {
    return { exifMissing: false, exifLat: dec(lat), exifLng: dec(lng) };
  }

  /** Ảnh không có EXIF, cũng không có GPS. */
  const withoutExif = { exifMissing: true, exifLat: null, exifLng: null };

  function input(
    overrides: Partial<PhotoSignalsInput> = {},
  ): PhotoSignalsInput {
    return {
      images: [withGps(10.77, 106.7)],
      roomLat: 10.77,
      roomLng: 106.7,
      ...overrides,
    };
  }

  // REQ: BR-FRAUD-010 (ảnh chụp xa địa chỉ tin là tín hiệu ảnh lấy từ nguồn khác)
  it('AC-FRAUD-020: ảnh chụp cách tin trên 50 km bị trừ điểm và nêu lý do', () => {
    const result = analyzePhotoSignals(
      input({
        // Hà Nội, trong khi tin ở TP.HCM
        images: [withGps(21.03, 105.85)],
      }),
    );

    expect(result.details.photoFarFromRoom).toBe(
      LISTING_WEIGHTS.photoFarFromRoom,
    );
    expect(result.reasons.join(' ')).toContain('50 km');
    expect(result.score).toBeGreaterThan(0);
  });

  // REQ: BR-FRAUD-010 (ngưỡng rộng: người chụp có thể ở ngoại thành)
  it('AC-FRAUD-021: ảnh chụp trong bán kính 50 km thì KHÔNG bị trừ điểm', () => {
    const result = analyzePhotoSignals(
      input({
        // Cách tin khoảng 10 km
        images: [withGps(10.85, 106.75)],
      }),
    );

    expect(result.details.photoFarFromRoom).toBe(0);
    expect(result.score).toBe(0);
  });

  // REQ: BR-FRAUD-010 (ảnh chụp màn hình không có EXIF là tín hiệu ảnh không thật)
  it('AC-FRAUD-022: TOÀN BỘ ảnh thiếu EXIF thì trừ điểm', () => {
    const result = analyzePhotoSignals(
      input({ images: [withoutExif, withoutExif] }),
    );

    expect(result.details.exifMissing).toBe(LISTING_WEIGHTS.exifMissing);
    expect(result.reasons.join(' ')).toContain('EXIF');
  });

  // Một ảnh có EXIF là đủ chứng minh chủ phòng có ảnh chụp thật
  it('AC-FRAUD-023: chỉ MỘT ảnh thiếu EXIF thì không phạt — tránh phạt oan', () => {
    const result = analyzePhotoSignals(
      input({ images: [withGps(10.77, 106.7), withoutExif] }),
    );

    expect(result.details.exifMissing).toBe(0);
  });

  // REQ: BR-FRAUD-008 (thiếu dữ liệu để chấm thì 0 điểm, không coi là gian lận)
  it('AC-FRAUD-024: không có ảnh nào thì 0 điểm, không phạt hai lần', () => {
    const result = analyzePhotoSignals(input({ images: [] }));

    expect(result.score).toBe(0);
    expect(result.reasons).toEqual([]);
  });

  it('AC-FRAUD-025: tin thiếu toạ độ thì bỏ luật khoảng cách, vẫn chấm EXIF', () => {
    const result = analyzePhotoSignals(
      input({
        images: [withoutExif],
        roomLat: null,
        roomLng: null,
      }),
    );

    expect(result.details.photoFarFromRoom).toBe(0);
    expect(result.details.exifMissing).toBe(LISTING_WEIGHTS.exifMissing);
  });

  // REQ: BR-UPLOAD-001 (toạ độ GPS chỉ dùng nội bộ, không trả ra ngoài)
  it('AC-FRAUD-026: kết quả KHÔNG chứa toạ độ GPS của ảnh', () => {
    const result = analyzePhotoSignals(
      input({ images: [withGps(21.03, 105.85)] }),
    );

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('21.03');
    expect(serialized).not.toContain('105.85');
  });
});
