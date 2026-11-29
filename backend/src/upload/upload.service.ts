import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { contentHash, isTooSmall, readExif } from './image-hash';

export interface UploadResult {
  url: string;
  /** ETag của Cloudinary — giữ để tương thích chỗ đang đọc, **không** dùng để phát hiện trùng. */
  hash: string;
  /**
   * `BR-FRAUD-011`: băm **nội dung gốc** của file, không phải ETag. Đây mới là
   * thứ dùng để phát hiện ảnh trùng — ETag sinh trên bản đã nén nên ảnh bị cắt
   * lại rồi tải lên sẽ có ETag mới và lọt qua.
   */
  contentHash: string;
  /**
   * `FR-UPLOAD-007`: EXIF đọc **trước khi nén**. `BR-UPLOAD-001`: GPS dùng
   * **nội bộ** để đối chiếu vị trí, không trả ra API công khai.
   */
  exifTakenAt: Date | null;
  exifLat: number | null;
  exifLng: number | null;
  exifMissing: boolean;
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(private configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.get('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.get('CLOUDINARY_API_KEY'),
      api_secret: this.configService.get('CLOUDINARY_API_SECRET'),
    });
  }

  async uploadImage(file: Express.Multer.File): Promise<UploadResult> {
    // REQ: BR-UPLOAD-002 (ảnh quá nhỏ gần như chắc chắn không phải ảnh phòng)
    if (isTooSmall(file.buffer)) {
      throw new BadRequestException(
        'Ảnh quá nhỏ để làm ảnh tin đăng. Vui lòng dùng ảnh chụp thật, cạnh dài từ 400 pixel.',
      );
    }

    // Băm TRƯỚC khi upload vì Cloudinary nén ảnh (`transformation`) làm mất
    // thông tin gốc
    const content = contentHash(file.buffer);

    // REQ: FR-UPLOAD-007 — đọc EXIF TRƯỚC khi nén (transformation làm mất EXIF)
    const exif = await readExif(file.buffer);

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'phong_tro_vn/rooms',
            transformation: [
              { width: 1280, height: 720, crop: 'fill' },
              { quality: 'auto' },
            ],
            // `BR-UPLOAD-001`: không giữ GPS/EXIF công khai. `strip_metadata`
            // bảo đảm toạ độ nhà người dùng không lộ ra CDN công khai.
            strip_metadata: true,
          },
          (error, result) => {
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
            if (error) reject(error);
            else
              resolve({
                url: result!.secure_url,
                hash: result!.etag || '',
                contentHash: content,
                exifTakenAt: exif.takenAt,
                exifLat: exif.lat,
                exifLng: exif.lng,
                exifMissing: exif.missing,
              });
          },
        )
        .end(file.buffer);
    });
  }

  async uploadMultipleImages(
    files: Express.Multer.File[],
  ): Promise<UploadResult[]> {
    const uploadPromises = files.map((file) => this.uploadImage(file));
    return Promise.all(uploadPromises);
  }

  async deleteImage(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId);
  }
}
