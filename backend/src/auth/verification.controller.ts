import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { JwtGuard } from './guards/jwt.guard';
import { VerificationService } from './verification.service';

export class ConfirmVerificationDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6, { message: 'Mã xác minh phải đúng 6 chữ số' })
  @IsNotEmpty()
  code: string;
}

/**
 * Xác minh danh tính để mở hạn mức đăng tin (`ENG-039`).
 *
 * Vì sao ở `auth`: đây là cơ chế xác thực danh tính, dùng lại `MailService` và
 * nguyên tắc OTP của module này. Không tạo module mới chỉ vì nó phục vụ
 * `rooms` — nó phục vụ danh tính người dùng.
 */
@ApiTags('Auth')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('auth/verification')
export class VerificationController {
  constructor(private verificationService: VerificationService) {}

  // REQ: ENG-039 (gửi mã xác minh tới email của chính người dùng)
  @Post('request')
  @ApiOperation({ summary: 'Send a verification code to my email' })
  request(@Req() req: any) {
    return this.verificationService.requestVerification(req.user.id);
  }

  // REQ: BR-ROOM-012 (xác minh xong thì hạn mức từ 3 lên 10 tin)
  @Post('confirm')
  @ApiOperation({ summary: 'Confirm the code and verify my account' })
  confirm(@Req() req: any, @Body() dto: ConfirmVerificationDto) {
    return this.verificationService.confirmVerification(req.user.id, dto.code);
  }

  @Get('status')
  @ApiOperation({ summary: 'My verification status and listing quota' })
  status(@Req() req: any) {
    return this.verificationService.getStatus(req.user.id);
  }
}
