import {
  Controller,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { UploadService } from './upload.service';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FilesInterceptor } from '@nestjs/platform-express';

@ApiTags('Upload')
@Controller('upload')
export class UploadController {
  constructor(private uploadService: UploadService) {}

  @Post('images')
  @ApiOperation({ summary: 'Upload multiple images' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
  })
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          cb(new Error('Only image files are allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async uploadImage(@UploadedFiles() files: Express.Multer.File[]) {
    const results = await this.uploadService.uploadMultipleImages(files);
    return {
      urls: results.map((r) => r.url),
      hashes: results.map((r) => r.hash),
      // `BR-FRAUD-011`: băm nội dung gốc — thứ DUY NHẤT dùng để phát hiện ảnh
      // trùng. Web phải gửi lại khi tạo tin, nếu không cột `contentHash` rỗng và
      // luật chống trùng ảnh không bao giờ chạy.
      contentHashes: results.map((r) => r.contentHash),
      // `FR-UPLOAD-007`, `BR-FRAUD-010`: ảnh thiếu EXIF là tín hiệu ảnh chụp màn
      // hình hoặc tải về. Chỉ trả cờ, KHÔNG trả toạ độ GPS (`BR-UPLOAD-001`).
      exifMissing: results.map((r) => r.exifMissing),
    };
  }
}
