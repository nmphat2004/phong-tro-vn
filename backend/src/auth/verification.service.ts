import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from './mail.service';

/** Số lần nhập sai tối đa trước khi mã bị vô hiệu. */
export const MAX_VERIFICATION_ATTEMPTS = 5;

/** Mã có hiệu lực bao lâu (phút). */
export const VERIFICATION_TTL_MINUTES = 15;

/**
 * Xác minh danh tính để mở hạn mức đăng tin (`ENG-039`).
 *
 * Vì sao cần: `BR-ROOM-012` cho tài khoản **đã xác minh** đăng 10 tin, chưa xác
 * minh chỉ 3 — nhưng trước đây không có đường nào bật `users.isVerified` lên,
 * nên hạn mức 10 không ai chạm tới được.
 *
 * Dùng **email** chứ không SMS: dự án đã có `MailService` và luồng OTP quen
 * thuộc (băm mã, đếm lần thử, hết hạn). Thêm nhà cung cấp SMS là thêm chi phí và
 * hợp đồng mới, chưa cần ở giai đoạn này.
 *
 * Mã **băm** bằng bcrypt, không lưu thô — cùng nguyên tắc `API-009`.
 */
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
  ) {}

  /** Sinh mã 6 chữ số. Dùng `randomInt` (CSPRNG), không `Math.random`. */
  private generateCode(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }

  /**
   * Gửi mã xác minh tới email của chính người dùng đang đăng nhập.
   *
   * Tài khoản đã xác minh rồi thì từ chối — gửi lại chỉ làm người dùng chờ vô ích.
   */
  async requestVerification(userId: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, isVerified: true },
    });
    if (!user) throw new NotFoundException('User not found');

    if (user.isVerified) {
      throw new BadRequestException('Tài khoản của bạn đã được xác minh rồi');
    }

    const code = this.generateCode();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(
      Date.now() + VERIFICATION_TTL_MINUTES * 60 * 1000,
    );

    // Mã cũ bị đóng lại trước khi tạo mã mới: chỉ một mã còn sống tại một thời
    // điểm (ràng buộc unique một phần ở CSDL cũng bảo đảm điều này)
    await this.prisma.verificationCode.updateMany({
      where: { userId, purpose: 'ACCOUNT_VERIFICATION', usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.verificationCode.create({
      data: {
        userId,
        purpose: 'ACCOUNT_VERIFICATION',
        codeHash,
        expiresAt,
      },
    });

    try {
      await this.mailService.sendVerificationCode(user.email, code);
    } catch (error) {
      // Không nuốt lỗi gửi mail: người dùng phải biết mã không tới được
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Gửi mã xác minh lỗi (user ${userId}): ${reason}`);
      throw new BadRequestException(
        'Không gửi được email xác minh. Vui lòng thử lại sau.',
      );
    }

    return {
      message: `Đã gửi mã xác minh tới ${this.maskEmail(user.email)}. Mã có hiệu lực ${VERIFICATION_TTL_MINUTES} phút.`,
    };
  }

  /**
   * Nhập mã để xác minh. Thành công thì bật `users.isVerified = true`.
   *
   * `MAX_VERIFICATION_ATTEMPTS`: quá số lần thì vô hiệu mã, buộc xin mã mới —
   * nếu không thì 10^6 mã có thể dò hết trong vài phút.
   */
  async confirmVerification(
    userId: string,
    code: string,
  ): Promise<{ message: string; isVerified: boolean }> {
    const record = await this.prisma.verificationCode.findFirst({
      where: {
        userId,
        purpose: 'ACCOUNT_VERIFICATION',
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException(
        'Chưa có mã xác minh nào. Hãy yêu cầu gửi mã trước.',
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Mã đã hết hạn. Hãy yêu cầu gửi mã mới.');
    }

    if (record.attempts >= MAX_VERIFICATION_ATTEMPTS) {
      await this.prisma.verificationCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      throw new BadRequestException(
        'Bạn đã nhập sai quá số lần cho phép. Hãy yêu cầu gửi mã mới.',
      );
    }

    const isMatch = await bcrypt.compare(code, record.codeHash);
    if (!isMatch) {
      await this.prisma.verificationCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException(
        `Mã không đúng. Bạn còn ${MAX_VERIFICATION_ATTEMPTS - record.attempts - 1} lần thử.`,
      );
    }

    // Đúng mã: đóng mã và bật cờ xác minh trong cùng một giao dịch
    await this.prisma.$transaction([
      this.prisma.verificationCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { isVerified: true },
      }),
    ]);

    return {
      message: 'Đã xác minh tài khoản. Bạn đăng được 10 tin.',
      isVerified: true,
    };
  }

  /** Trạng thái xác minh và mức hạn mức đi kèm. */
  async getStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isVerified: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    return {
      isVerified: user.isVerified,
      // Hạn mức lấy từ cùng nguồn với `rooms.quota` (BR-ROOM-012)
      limit: user.isVerified ? 10 : 3,
      email: this.maskEmail(user.email),
    };
  }

  /** Che email khi trả ra: `a***@example.com`. */
  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!domain) return email;
    const visible = local.slice(0, 1);
    return `${visible}${'*'.repeat(Math.max(local.length - 1, 2))}@${domain}`;
  }
}
