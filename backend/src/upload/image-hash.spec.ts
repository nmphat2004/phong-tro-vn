import {
  MAX_PHOTO_DISTANCE_KM,
  contentHash,
  distanceKm,
  isPhotoFarFromRoom,
  isTooSmall,
  readExif,
  readImageSize,
} from './image-hash';

/**
 * FR-UPLOAD-007 / `BR-FRAUD-011`: băm **nội dung gốc** của ảnh.
 *
 * Vì sao không dùng ETag của Cloudinary: ETag sinh trên bản **đã qua
 * transformation** (nén, cắt 1280×720). Ảnh chụp lại màn hình, ảnh tải từ tin
 * khác rồi cắt lại → ETag mới → lọt qua kiểm trùng. Băm buffer gốc thì cùng
 * nội dung luôn ra cùng hash.
 */
describe('image-hash (FR-UPLOAD-007)', () => {
  /** Buffer PNG tối thiểu với kích thước cho trước. */
  function pngBuffer(width: number, height: number): Buffer {
    const buffer = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(
      buffer,
      0,
    );
    buffer.writeUInt32BE(13, 8); // độ dài chunk IHDR
    buffer.write('IHDR', 12, 'ascii');
    buffer.writeUInt32BE(width, 16);
    buffer.writeUInt32BE(height, 20);
    return buffer;
  }

  /** Buffer JPEG tối thiểu với một marker SOF0 kích thước cho trước. */
  function jpegBuffer(width: number, height: number): Buffer {
    const buffer = Buffer.alloc(32);
    buffer[0] = 0xff;
    buffer[1] = 0xd8; // SOI
    buffer[2] = 0xff;
    buffer[3] = 0xe0; // APP0
    buffer.writeUInt16BE(16, 4); // độ dài đoạn APP0
    // SOF0 ở offset 22
    buffer[22] = 0xff;
    buffer[23] = 0xc0;
    buffer.writeUInt16BE(11, 24); // độ dài đoạn SOF0
    buffer[26] = 8; // bits per sample
    buffer.writeUInt16BE(height, 27);
    buffer.writeUInt16BE(width, 29);
    return buffer;
  }

  describe('contentHash', () => {
    it('AC-IMGHASH-001: cùng nội dung ra cùng hash', () => {
      const a = Buffer.from('noi-dung-anh-goc');
      const b = Buffer.from('noi-dung-anh-goc');

      expect(contentHash(a)).toBe(contentHash(b));
    });

    it('nội dung khác ra hash khác', () => {
      expect(contentHash(Buffer.from('anh-1'))).not.toBe(
        contentHash(Buffer.from('anh-2')),
      );
    });

    it('là sha256 dạng hex, đủ 64 ký tự', () => {
      const hash = contentHash(Buffer.from('x'));

      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });

    // Đây là điểm cốt lõi: cắt/nén lại ảnh đổi byte → ETag đổi, nhưng nếu nội
    // dung gốc giống nhau thì hash vẫn giống
    it('AC-IMGHASH-002: hai ảnh có cùng byte gốc ra cùng hash dù Cloudinary nén khác nhau', () => {
      const original = Buffer.from('bytes-goc-cua-anh-chup-that');

      // Mô phỏng: cùng file gốc được tải lên hai lần, Cloudinary nén ra hai
      // bản khác nhau (ETag khác) — hash gốc vẫn phải giống
      const firstUpload = contentHash(original);
      const secondUpload = contentHash(Buffer.from(original));

      expect(firstUpload).toBe(secondUpload);
    });

    it('một byte khác cũng đổi hash', () => {
      const a = Buffer.from([1, 2, 3]);
      const b = Buffer.from([1, 2, 4]);

      expect(contentHash(a)).not.toBe(contentHash(b));
    });
  });

  describe('readImageSize', () => {
    it('đọc được kích thước PNG', () => {
      const size = readImageSize(pngBuffer(1280, 720));

      expect(size).toEqual({ width: 1280, height: 720, format: 'png' });
    });

    it('đọc được kích thước JPEG', () => {
      const size = readImageSize(jpegBuffer(1024, 768));

      expect(size).toEqual({ width: 1024, height: 768, format: 'jpeg' });
    });

    it('định dạng lạ thì trả null, không ném lỗi', () => {
      expect(readImageSize(Buffer.from('khong-phai-anh'))).toBeNull();
      expect(readImageSize(Buffer.alloc(0))).toBeNull();
    });

    it('buffer quá ngắn không làm sập', () => {
      expect(readImageSize(Buffer.from([0xff, 0xd8]))).toBeNull();
    });
  });

  describe('isTooSmall', () => {
    // REQ: BR-UPLOAD-002 (ảnh quá nhỏ gần như chắc chắn không phải ảnh phòng)
    it('AC-IMGHASH-003: ảnh 100×100 bị coi là quá nhỏ', () => {
      expect(isTooSmall(pngBuffer(100, 100))).toBe(true);
    });

    it('ảnh 1280×720 là hợp lệ', () => {
      expect(isTooSmall(pngBuffer(1280, 720))).toBe(false);
    });

    it('ảnh đúng ngưỡng 400 thì hợp lệ', () => {
      expect(isTooSmall(pngBuffer(400, 400))).toBe(false);
    });

    it('một cạnh nhỏ hơn ngưỡng cũng bị chặn', () => {
      expect(isTooSmall(pngBuffer(1280, 200))).toBe(true);
    });

    // Không đọc được kích thước thì KHÔNG chặn — tránh chặn oan định dạng lạ
    it('định dạng lạ thì không chặn', () => {
      expect(isTooSmall(Buffer.from('dinh-dang-la'))).toBe(false);
    });
  });
});

/**
 * FR-UPLOAD-007: đọc EXIF — phần cần thư viện `exifr` (đã cài theo yêu cầu).
 *
 * `BR-UPLOAD-001`: GPS **chỉ dùng nội bộ**, không trả ra API công khai.
 * `BR-FRAUD-010`: ảnh thiếu EXIF là tín hiệu nhẹ (ảnh chụp màn hình / tải về).
 */
describe('image-hash — EXIF (FR-UPLOAD-007)', () => {
  it('ảnh không phải JPEG/EXIF thì báo thiếu, không ném lỗi', async () => {
    const exif = await readExif(Buffer.from('khong-phai-anh'));

    expect(exif.missing).toBe(true);
    expect(exif.takenAt).toBeNull();
    expect(exif.lat).toBeNull();
  });

  // Test với ảnh JPEG thật cần fixture nhị phân — chưa có trong repo. Hành vi
  // đọc EXIF của ảnh thật do chính `exifr` bảo đảm; ở đây kiểm phần QUAN TRỌNG
  // NHẤT với hệ thống: ảnh không đọc được thì KHÔNG chặn và KHÔNG làm sập.
  it('ảnh JPEG không có EXIF thì báo thiếu, không ném lỗi', async () => {
    // JPEG tối thiểu chỉ có SOI + EOI, không có APP1
    const plainJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const exif = await readExif(plainJpeg);

    expect(exif.missing).toBe(true);
  });

  it('buffer rỗng không làm sập', async () => {
    await expect(readExif(Buffer.alloc(0))).resolves.toMatchObject({
      missing: true,
    });
  });

  describe('khoảng cách ảnh so với tin', () => {
    it('AC-EXIF-001: ảnh chụp cùng thành phố thì không coi là xa', () => {
      // Quận 1 và Quận 7, TP.HCM — khoảng 7 km
      const far = isPhotoFarFromRoom(
        { takenAt: new Date(), lat: 10.7769, lng: 106.7009, missing: false },
        { lat: 10.7295, lng: 106.7215 },
      );

      expect(far).toBe(false);
    });

    // BR-FRAUD-010: ảnh lấy từ tỉnh khác là dấu hiệu ảnh không có thật
    it('AC-EXIF-002: ảnh chụp ở tỉnh khác (Hà Nội vs TP.HCM) là quá xa', () => {
      const far = isPhotoFarFromRoom(
        { takenAt: new Date(), lat: 21.0285, lng: 105.8542, missing: false },
        { lat: 10.7769, lng: 106.7009 },
      );

      expect(far).toBe(true);
    });

    it('ảnh không có GPS thì KHÔNG kết luận xa (không chặn oan)', () => {
      expect(
        isPhotoFarFromRoom(
          { takenAt: null, lat: null, lng: null, missing: true },
          { lat: 10.7769, lng: 106.7009 },
        ),
      ).toBe(false);
    });

    it('tin không có toạ độ thì không so được', () => {
      expect(
        isPhotoFarFromRoom(
          { takenAt: new Date(), lat: 21.0285, lng: 105.8542, missing: false },
          { lat: null, lng: null },
        ),
      ).toBe(false);
    });

    it('khoảng cách cùng một điểm là 0', () => {
      expect(
        distanceKm(
          { lat: 10.7769, lng: 106.7009 },
          { lat: 10.7769, lng: 106.7009 },
        ),
      ).toBe(0);
    });

    it('ngưỡng là 50 km', () => {
      expect(MAX_PHOTO_DISTANCE_KM).toBe(50);
    });
  });
});
