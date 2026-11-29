import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { UploadService } from './upload.service';
import { contentHash } from './image-hash';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn().mockResolvedValue({ result: 'ok' }),
    },
  },
}));

/**
 * ENG-003: phủ unit test cho `UploadService` — cấu hình Cloudinary lấy từ biến
 * môi trường, cắt khung 1280×720 và trả `hash` từ `etag`.
 */
describe('UploadService (ENG-003)', () => {
  let service: UploadService;

  const cloudinaryMock = cloudinary as unknown as {
    config: jest.Mock;
    uploader: { upload_stream: jest.Mock; destroy: jest.Mock };
  };

  const env: Record<string, string> = {
    CLOUDINARY_CLOUD_NAME: 'cloud-demo',
    CLOUDINARY_API_KEY: 'key-demo',
    CLOUDINARY_API_SECRET: 'secret-demo',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    const configService = {
      get: jest.fn((key: string) => env[key]),
    };
    service = new UploadService(configService as unknown as ConfigService);
  });

  it('cấu hình Cloudinary bằng ba biến môi trường', () => {
    expect(cloudinaryMock.config).toHaveBeenCalledWith({
      cloud_name: 'cloud-demo',
      api_key: 'key-demo',
      api_secret: 'secret-demo',
    });
  });

  // REQ: BR-DATA-007 (ảnh phòng cắt 16:9, tối đa 1280×720)
  it('AC-UPLOAD-001: upload cắt khung 1280×720 fill và trả url + etag', async () => {
    const end = jest.fn();
    cloudinaryMock.uploader.upload_stream.mockImplementation(
      (options: unknown, callback: (e: unknown, r: unknown) => void) => {
        callback(null, { secure_url: 'https://cdn/x.jpg', etag: 'abc123' });
        return { end };
      },
    );

    const file = { buffer: Buffer.from('anh') } as Express.Multer.File;
    const result = await service.uploadImage(file);

    expect(result).toEqual({
      url: 'https://cdn/x.jpg',
      hash: 'abc123',
      // BR-FRAUD-011: thêm băm nội dung gốc
      contentHash: contentHash(Buffer.from('anh')),
      // FR-UPLOAD-007: thêm EXIF; buffer 'anh' không phải ảnh nên thiếu EXIF
      exifTakenAt: null,
      exifLat: null,
      exifLng: null,
      exifMissing: true,
    });
    expect(cloudinaryMock.uploader.upload_stream).toHaveBeenCalledWith(
      expect.objectContaining({
        folder: 'phong_tro_vn/rooms',
        transformation: [
          { width: 1280, height: 720, crop: 'fill' },
          { quality: 'auto' },
        ],
      }),
      expect.any(Function) as unknown,
    );
    expect(end).toHaveBeenCalledWith(file.buffer);
  });

  it('Cloudinary trả lỗi thì promise bị từ chối', async () => {
    cloudinaryMock.uploader.upload_stream.mockImplementation(
      (_options: unknown, callback: (e: unknown, r: unknown) => void) => {
        callback(new Error('tải ảnh hỏng'), null);
        return { end: jest.fn() };
      },
    );

    const file = { buffer: Buffer.from('anh') } as Express.Multer.File;

    await expect(service.uploadImage(file)).rejects.toThrow('tải ảnh hỏng');
  });

  it('result thiếu etag thì hash là chuỗi rỗng', async () => {
    cloudinaryMock.uploader.upload_stream.mockImplementation(
      (_options: unknown, callback: (e: unknown, r: unknown) => void) => {
        callback(null, { secure_url: 'https://cdn/y.jpg' });
        return { end: jest.fn() };
      },
    );

    const result = await service.uploadImage({
      buffer: Buffer.from('anh'),
    } as Express.Multer.File);

    expect(result.hash).toBe('');
  });

  it('upload nhiều ảnh giữ đúng thứ tự đầu vào', async () => {
    let call = 0;
    cloudinaryMock.uploader.upload_stream.mockImplementation(
      (_options: unknown, callback: (e: unknown, r: unknown) => void) => {
        call += 1;
        callback(null, {
          secure_url: `https://cdn/${call}.jpg`,
          etag: `h${call}`,
        });
        return { end: jest.fn() };
      },
    );

    const files = [
      { buffer: Buffer.from('a') },
      { buffer: Buffer.from('b') },
    ] as Express.Multer.File[];

    const results = await service.uploadMultipleImages(files);

    // BR-FRAUD-011: kết quả có thêm `contentHash` nên so khớp từng phần
    expect(results).toEqual([
      expect.objectContaining({ url: 'https://cdn/1.jpg', hash: 'h1' }),
      expect.objectContaining({ url: 'https://cdn/2.jpg', hash: 'h2' }),
    ]);
  });

  it('xoá ảnh gọi Cloudinary destroy theo publicId', async () => {
    await service.deleteImage('phong_tro_vn/rooms/x');

    expect(cloudinaryMock.uploader.destroy).toHaveBeenCalledWith(
      'phong_tro_vn/rooms/x',
    );
  });
});
