import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MAX_QA_LENGTH,
  MIN_QA_LENGTH,
  answerQuestion,
  askQuestion,
  listQuestions,
  moderateAnswer,
  moderateQuestion,
} from './review-qa';
import { approveAllPendingQa, listQaForAdmin } from './review-qa.admin';

export class QaContentDto {
  // REQ: BR-REVIEW-013 (câu hỏi/đáp qua kiểm duyệt)
  @ApiProperty({ example: 'Phòng này cách âm thế nào ạ?' })
  @IsString()
  @IsNotEmpty()
  @MinLength(MIN_QA_LENGTH)
  @MaxLength(MAX_QA_LENGTH)
  content: string;
}

export class ModerateQaDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  status: 'APPROVED' | 'REJECTED';
}

/**
 * Hỏi đáp dưới đánh giá (`FR-REVIEW-011`).
 *
 * `BR-REVIEW-012`: không số điện thoại, không giá trong nội dung công khai.
 * `BR-REVIEW-013`: câu hỏi/đáp **qua kiểm duyệt** như đánh giá, chỉ hiện khi
 * `APPROVED`.
 */
@ApiTags('Reviews')
@Controller('reviews')
export class ReviewQaController {
  constructor(private prisma: PrismaService) {}

  // Công khai — người chưa đăng nhập vẫn đọc được câu hỏi đã duyệt
  @Get(':id/questions')
  @ApiOperation({ summary: 'Approved Q&A under a review' })
  list(@Param('id') id: string) {
    return listQuestions(this.prisma, id);
  }

  @Post(':id/questions')
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Ask a question under a review' })
  ask(@Param('id') id: string, @Req() req: any, @Body() dto: QaContentDto) {
    return askQuestion(this.prisma, id, req.user, dto.content);
  }

  /**
   * Hàng duyệt Q&A (`BR-ADMIN-007`).
   *
   * Đặt trong controller có prefix `reviews` để thành `/reviews/queue` — đúng
   * nhóm tài nguyên. Đặt ở controller không prefix thì thành `/queue` trần, dễ
   * lẫn với route khác và khó đoán.
   */
  @Get('queue')
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Q&A waiting for moderation (admin)' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({
    name: 'roomId',
    required: false,
    description: 'Chỉ xem hỏi đáp của một tin',
  })
  @ApiQuery({
    name: 'district',
    required: false,
    description: 'Chỉ xem hỏi đáp của tin trong quận (khớp một phần địa chỉ)',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    description: 'Từ ngày (YYYY-MM-DD), tính từ 00:00',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    description: 'Đến hết ngày (YYYY-MM-DD), bao gồm cả ngày đó',
  })
  queue(
    @Req() req: any,
    @Query('status') status?: 'PENDING' | 'APPROVED' | 'REJECTED',
    @Query('page') page?: string,
    @Query('roomId') roomId?: string,
    @Query('district') district?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const parsed = Number(page);
    return listQaForAdmin(this.prisma, req.user, {
      status,
      page: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
      roomId: roomId || undefined,
      district: district || undefined,
      from: from || undefined,
      to: to || undefined,
    });
  }

  /**
   * Duyệt **hàng loạt** (`ENG-037`).
   *
   * Dùng `POST` vì đây là thao tác ghi. Chỉ duyệt trong **phạm vi đã lọc** — cùng
   * `roomId`/`district`/khoảng ngày với danh sách admin đang xem. Duyệt cả bảng thì
   * một cú bấm sai xoá mất việc của người khác, không lấy lại được.
   */
  @Post('queue/approve-all')
  @ApiBearerAuth()
  // Thiếu dòng này thì `req.user` là `undefined` và `can()` ném TypeError (500),
  // không phải 401/403 — đã gặp đúng lỗi này khi thử endpoint.
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Approve all pending Q&A in the current filter' })
  @ApiQuery({ name: 'roomId', required: false })
  @ApiQuery({ name: 'district', required: false })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  approveAll(
    @Req() req: any,
    @Query('roomId') roomId?: string,
    @Query('district') district?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return approveAllPendingQa(this.prisma, req.user, {
      roomId: roomId || undefined,
      district: district || undefined,
      from: from || undefined,
      to: to || undefined,
    });
  }
}

/** Trả lời và duyệt câu hỏi/đáp. */
@ApiTags('Reviews')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller()
export class ReviewAnswerController {
  constructor(private prisma: PrismaService) {}

  // REQ: BR-REVIEW-012 (không số điện thoại, không giá)
  @Post('questions/:questionId/answers')
  @ApiOperation({ summary: 'Answer a review question' })
  answer(
    @Param('questionId') questionId: string,
    @Req() req: any,
    @Body() dto: QaContentDto,
  ) {
    return answerQuestion(this.prisma, questionId, req.user, dto.content);
  }

  // REQ: BR-ADMIN-007 (duyệt chung hàng với đánh giá)
  @Put('questions/:questionId/moderate')
  @ApiOperation({ summary: 'Approve or reject a question (admin)' })
  moderateQuestion(
    @Param('questionId') questionId: string,
    @Req() req: any,
    @Body() dto: ModerateQaDto,
  ) {
    return moderateQuestion(this.prisma, questionId, req.user, dto.status);
  }

  @Put('answers/:answerId/moderate')
  @ApiOperation({ summary: 'Approve or reject an answer (admin)' })
  moderateAnswer(
    @Param('answerId') answerId: string,
    @Req() req: any,
    @Body() dto: ModerateQaDto,
  ) {
    return moderateAnswer(this.prisma, answerId, req.user, dto.status);
  }
}
