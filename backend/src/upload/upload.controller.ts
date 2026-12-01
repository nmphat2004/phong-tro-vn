import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { UploadService } from './upload.service';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { consumeUploadQuota, getUploadUsage } from './upload.quota';

/**
 * Tải ảnh lên (`FR-UPLOAD-007`).
 *
 * **Lỗi đã sửa**: route này từng **không có `JwtGuard`** — bất kỳ ai trên
 * Internet cũng đẩy được ảnh lên CDN của dự án, không cần tài khoản. Đó là băng
 * thông của mình bị người khác dùng, và là chỗ để đẩy nội dung bất kỳ lên tên
 * miền của mình. Phát hiện khi viết test `AC-UPLOAD-021`, không phải khi đọc code.
 */
@ApiTags('Upload')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('upload')
export class UploadController {
  constructor(
    private uploadService: UploadService,
    private prisma: PrismaService,
  ) {}

  @Post('images')
  @ApiOperation({ summary: 'Upload multiple images' })
  // `API-008`: upload tốn băng thông và tiền CDN, nên siết chặt hơn mức chung
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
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
  async uploadImage(
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: any,
  ) {
    /**
     * Không có file thì trả `400`, không phải `500`.
     *
     * Trước đây `files` là `undefined` khi request không có phần `files`, và
     * `uploadMultipleImages(undefined)` ném `TypeError` → `500`. Người dùng gửi
     * form thiếu ảnh nhận "lỗi máy chủ" và tưởng hệ thống hỏng.
     */
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestException('Chưa chọn ảnh nào để tải lên');
    }

    /**
     * `ENG-041`: hạn mức **theo tài khoản mỗi ngày**.
     *
     * `@Throttle` ở trên chỉ giới hạn mỗi IP; một tài khoản đổi IP (mạng di động,
     * VPN) vẫn đẩy được ảnh lên CDN trong nhiều giờ. Kiểm **trước** khi tải lên để
     * không tốn băng thông cho ảnh chắc chắn bị từ chối.
     */
    const quota = await consumeUploadQuota(
      this.prisma,
      req.user.id,
      files.length,
    );
    if (!quota.allowed) {
      throw new BadRequestException(
        `Mỗi ngày bạn được tải lên ${quota.limit} ảnh. Hôm nay đã dùng ${quota.used}. Vui lòng thử lại vào ngày mai.`,
      );
    }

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

  /**
   * `ENG-041`: số ảnh đã dùng hôm nay + hạn mức.
   *
   * Cho web hiện "còn bao nhiêu" **trước** khi người dùng chọn ảnh. Không có nó thì
   * người dùng chỉ biết đã vượt khi bấm tải lên và nhận lỗi — sau khi đã chờ upload
   * xong.
   *
   * Không ghi gì nên gọi lại nhiều lần không ảnh hưởng hạn mức.
   */
  @Get('images/quota')
  @ApiOperation({ summary: 'Daily image upload quota for the current user' })
  quota(@Req() req: any) {
    return getUploadUsage(this.prisma, req.user.id);
  }
}
