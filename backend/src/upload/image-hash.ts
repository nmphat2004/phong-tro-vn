import { createHash } from 'node:crypto';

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
