import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI, type Part } from '@google/generative-ai';

/**
 * Một ảnh gửi kèm prompt cho mô hình đọc được ảnh (`FR-ROOM-012`).
 *
 * `BR-DATA-011`: ảnh rời khỏi hệ thống sang Google — chỗ gọi phải nói rõ điều
 * này cho người dùng, không im lặng gửi.
 */
export interface AiImagePart {
  /** `image/jpeg`, `image/png`, `image/webp`. */
  mimeType: string;
  /** Nội dung ảnh dạng base64 thuần (không có tiền tố `data:`). */
  base64: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  // Danh sách lưu trữ các client AI và model tương ứng với từng API key
  private apiClients: {
    genAI: GoogleGenerativeAI;
    model: any;
    keySnippet: string;
  }[] = [];
  // Chỉ mục (Index) của API Key hiện tại đang được sử dụng
  private currentKeyIndex = 0;

  // ── In-memory TTL cache ──────────────────────────────────────────
  private cache = new Map<string, { value: string; expiresAt: number }>();
  private readonly TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ

  constructor(private configService: ConfigService) {
    const keys: string[] = [];

    // 1. Lấy danh sách API Key chính (hỗ trợ phân tách nhiều key bằng dấu phẩy)
    const mainKeys = this.configService.get<string>('GEMINI_API_KEY');
    if (mainKeys) {
      keys.push(
        ...mainKeys
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      );
    }

    // 2. Lấy thêm danh sách API Key dự phòng nếu được định nghĩa (hỗ trợ dấu phẩy)
    const backupKeys = this.configService.get<string>('GEMINI_API_KEY_BACKUP');
    if (backupKeys) {
      keys.push(
        ...backupKeys
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      );
    }

    if (keys.length === 0) {
      this.logger.warn(
        'Không có GEMINI_API_KEY hoặc GEMINI_API_KEY_BACKUP; tính năng AI tạm tắt.',
      );
      return;
    }

    // Khởi tạo các đối tượng GoogleGenerativeAI client riêng biệt cho từng Key
    for (const apiKey of keys) {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: 'gemini-3-flash-preview',
      });
      // Lấy 4 ký tự cuối của key để hiển thị log kiểm tra (không log toàn bộ key để bảo mật)
      const keySnippet = `***${apiKey.slice(-4)}`;
      this.apiClients.push({ genAI, model, keySnippet });
    }

    this.logger.log(
      `[Gemini API Rotation] Đã cấu hình thành công ${this.apiClients.length} API Key để xoay vòng phòng chống lỗi 429.`,
    );
  }

  /** Có gọi được mô hình không — chỗ gọi tự quyết định tắt tính năng thay vì lỗi 500. */
  isAvailable(): boolean {
    return this.apiClients.length > 0;
  }

  // Hàm sinh văn bản từ Prompt hỗ trợ xoay vòng API Key tự động khi gặp lỗi (ví dụ lỗi 429)
  async generateText(prompt: string): Promise<string> {
    return this.generate(prompt, []);
  }

  /**
   * Sinh văn bản từ prompt **kèm ảnh** (`FR-ROOM-012`: AI đọc ảnh phòng để soạn
   * bản nháp tin đăng).
   *
   * `BR-DATA-011`: ảnh được gửi ra ngoài (Google). Chỗ gọi phải nói rõ cho người
   * dùng biết trước khi gọi hàm này.
   */
  async generateVision(prompt: string, images: AiImagePart[]): Promise<string> {
    if (images.length === 0) return '';
    return this.generate(prompt, images);
  }

  /**
   * Gọi mô hình, có cache và xoay vòng API Key.
   *
   * Cache theo **nội dung ảnh** chứ không chỉ theo prompt: hai bộ ảnh khác nhau
   * cùng một prompt mà dùng chung cache thì trả bản nháp của ảnh người khác.
   */
  private async generate(
    prompt: string,
    images: AiImagePart[],
  ): Promise<string> {
    const cacheKey = this.cacheKeyOf(prompt, images);

    // 1. Kiểm tra bộ nhớ đệm (Cache) trước để giảm lượt gọi API tối đa
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      this.logger.log('[AI Cache HIT] Trả kết quả trực tiếp từ cache');
      return cached.value;
    }

    if (this.apiClients.length === 0) {
      return '';
    }

    const request: string | Part[] =
      images.length === 0
        ? prompt
        : [
            ...images.map((image) => ({
              inlineData: { mimeType: image.mimeType, data: image.base64 },
            })),
            { text: prompt },
          ];

    const text = await this.requestWithRotation(request);
    if (!text) return '';

    // Lưu vào cache với thời gian sống (TTL) 24h
    this.cache.set(cacheKey, {
      value: text,
      expiresAt: Date.now() + this.TTL_MS,
    });
    // Dọn dẹp các cache entry cũ đã hết hạn
    this.cleanExpiredEntries();
    return text;
  }

  /** Khoá cache: prompt + dấu vân tay nội dung từng ảnh. */
  private cacheKeyOf(prompt: string, images: AiImagePart[]): string {
    if (images.length === 0) return prompt;
    const fingerprint = images
      .map((image) =>
        createHash('sha256').update(image.base64).digest('hex').slice(0, 16),
      )
      .join(',');
    return `${prompt}::${fingerprint}`;
  }

  /**
   * Gọi mô hình, gặp lỗi (429 hết hạn mức, key sai) thì xoay sang key kế tiếp.
   *
   * Không ném lỗi ra ngoài: trả chuỗi rỗng để luồng nghiệp vụ tự quyết định —
   * AI hỏng **không** được làm sập việc đăng tin (`ENG-012`).
   */
  private async requestWithRotation(request: string | Part[]): Promise<string> {
    const totalKeys = this.apiClients.length;
    let attempts = 0;

    while (attempts < totalKeys) {
      const client = this.apiClients[this.currentKeyIndex];
      try {
        this.logger.log(
          `[AI Cache MISS] Đang gọi Gemini API bằng Key Index: ${this.currentKeyIndex} (${client.keySnippet})...`,
        );
        const result = await client.model.generateContent(request);
        const response = await result.response;
        return response.text();
      } catch (error: any) {
        attempts++;
        this.logger.warn(
          `[Gemini API Error] Key Index: ${this.currentKeyIndex} (${client.keySnippet}) gặp lỗi. Số lần thử: ${attempts}/${totalKeys}. Chi tiết lỗi: ${error.message || error}`,
        );

        // Chuyển chỉ mục sang API Key tiếp theo trong mảng tròn
        this.currentKeyIndex = (this.currentKeyIndex + 1) % totalKeys;

        if (attempts >= totalKeys) {
          this.logger.error(
            `[Gemini API Critical] Tất cả ${totalKeys} API Key được cấu hình đều thất bại.`,
          );
          break;
        }

        this.logger.log(
          `[Gemini API Rotation] Tự động xoay vòng sang sử dụng Key Index mới: ${this.currentKeyIndex}`,
        );
      }
    }

    return '';
  }

  /** Xóa toàn bộ cache (dùng khi Admin cần reset) */
  clearCache(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.logger.log(`[AI Cache] Đã xóa ${size} mục trong cache`);
  }

  /** Lấy thông tin cache hiện tại */
  getCacheStats(): { size: number; ttlMs: number } {
    return { size: this.cache.size, ttlMs: this.TTL_MS };
  }

  /** Dọn dẹp các entry đã hết hạn */
  private cleanExpiredEntries(): void {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, entry] of this.cache) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      this.logger.log(`[AI Cache] Đã dọn ${cleaned} mục hết hạn`);
    }
  }
}
