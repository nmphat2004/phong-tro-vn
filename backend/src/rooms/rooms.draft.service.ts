import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { AiService, type AiImagePart } from '../analytics/ai.service';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  buildDraftPrompt,
  emptyDraft,
  parseDraftJson,
  toRoomDraft,
  type AmenityCatalogEntry,
  type RoomDraft,
} from './rooms.draft';

/**
 * Soạn bản nháp tin đăng từ ảnh (`FR-ROOM-012`, `ENG-038`).
 *
 * **Không ghi gì vào CSDL.** Ảnh gửi lên đây **không** được tải lên Cloudinary:
 * ảnh nháp chưa phải tin đăng, và giữ ảnh của người dùng trên CDN trước khi họ
 * đồng ý đăng là thu thập dữ liệu vô cớ. Chủ phòng xác nhận bản nháp rồi mới
 * `POST /upload/images` + `POST /rooms` như luồng đăng tin thường.
 *
 * `ADR-012`: máy chỉ đề xuất, người duyệt. Hàm này không có đường nào tạo tin.
 */

/** Số ảnh tối đa cho một lần soạn — nhiều hơn thì vừa tốn token vừa không thêm thông tin. */
export const MAX_DRAFT_IMAGES = 6;

/** Định dạng ảnh gửi được sang mô hình (Gemini nhận ba loại này). */
const ACCEPTED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

@Injectable()
export class RoomDraftService {
  private readonly logger = new Logger(RoomDraftService.name);

  constructor(
    private prisma: PrismaService,
    private aiService: AiService,
  ) {}

  /**
   * Đọc ảnh và trả bản nháp.
   *
   * AI lỗi, chưa cấu hình khoá, hay trả về chuỗi không đọc được thì trả bản nháp
   * rỗng kèm `aiUsed: false` — **không** ném 500: chủ phòng vẫn đăng tin bằng
   * cách gõ tay, việc soạn nháp hỏng không được chặn đường đăng tin.
   */
  async draftFromImages(files: Express.Multer.File[]): Promise<RoomDraft> {
    const images = this.toImageParts(files);

    // Chưa có khoá AI thì nói thẳng, đừng để người dùng chờ rồi nhận trang trắng
    if (!this.aiService.isAvailable()) {
      this.logger.warn(
        'Bỏ qua soạn nháp từ ảnh: chưa cấu hình GEMINI_API_KEY (FR-ROOM-012).',
      );
      return emptyDraft();
    }

    const catalog = await this.amenityCatalog();
    const prompt = buildDraftPrompt(catalog);

    try {
      const text = await this.aiService.generateVision(prompt, images);
      const draft = toRoomDraft(parseDraftJson(text), catalog);
      if (!draft.aiUsed) {
        this.logger.warn(
          'Mô hình không trả về trường dùng được; trả bản nháp rỗng.',
        );
      }
      return draft;
    } catch (error) {
      // `BR-FRAUD-008` tinh thần: thiếu dữ liệu thì không chặn, chỉ báo không dùng được
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Soạn nháp từ ảnh lỗi: ${reason}`);
      return emptyDraft();
    }
  }

  /** Ảnh từ multipart → phần gửi mô hình; kiểm số lượng và định dạng. */
  private toImageParts(files: Express.Multer.File[]): AiImagePart[] {
    if (!files || files.length === 0) {
      throw new BadRequestException(
        'Cần ít nhất một ảnh phòng để máy soạn nháp. Bạn chọn ảnh rồi thử lại.',
      );
    }

    if (files.length > MAX_DRAFT_IMAGES) {
      throw new BadRequestException(
        `Mỗi lần soạn nháp dùng tối đa ${MAX_DRAFT_IMAGES} ảnh. Bạn bỏ bớt ảnh rồi thử lại.`,
      );
    }

    return files.map((file) => {
      if (!this.isAcceptedMime(file.mimetype)) {
        throw new BadRequestException(
          'Chỉ nhận ảnh JPEG, PNG hoặc WebP. Bạn đổi định dạng ảnh rồi thử lại.',
        );
      }
      return {
        mimeType: file.mimetype,
        base64: file.buffer.toString('base64'),
      };
    });
  }

  private isAcceptedMime(mime: string): boolean {
    return (ACCEPTED_MIME as readonly string[]).includes(mime);
  }

  /**
   * Danh mục tiện nghi thật để mô hình chọn đúng tên.
   *
   * `FR-ROOM-009`: `Amenity` là danh mục dùng chung, seed ở `prisma/seed.ts`.
   */
  private amenityCatalog(): Promise<AmenityCatalogEntry[]> {
    return this.prisma.amenity.findMany({
      select: { id: true, name: true, value: true },
      orderBy: { name: 'asc' },
    });
  }
}
