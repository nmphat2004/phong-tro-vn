import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Delete,
  UseGuards,
  Req,
  Ip,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import { RevokeRentalDto } from './dto/revoke-rental.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { JwtGuard } from 'src/auth/guards/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import { listPendingRentalConfirmations } from './reviews.rental-pending';
import { getRentalLedger } from './rental-ledger';

@ApiTags('Reviews')
@Controller('rooms/:roomId/reviews')
export class ReviewsController {
  constructor(
    private reviewsService: ReviewsService,
    private prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get reviews for a room' })
  findByRoom(
    @Param('roomId') roomId: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    return this.reviewsService.findByRoom(roomId, page, limit);
  }

  /**
   * Sổ xác minh "đã thuê" của tin (`ENG-020`, `SCR-ROOM-07`).
   *
   * Công khai như danh sách đánh giá: người tìm phòng cần thấy tin này có bao nhiêu
   * đánh giá **đã xác minh thật** trước khi liên hệ, và không phải đăng nhập mới
   * xem được.
   */
  @Get('rental-ledger')
  @ApiOperation({ summary: 'Rental verification ledger for a room' })
  rentalLedger(@Param('roomId') roomId: string) {
    return getRentalLedger(this.prisma, roomId);
  }

  @Get('eligibility')
  @ApiOperation({ summary: 'Check if user can review this room' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  checkEligibility(@Param('roomId') roomId: string, @Req() req: any) {
    return this.reviewsService.checkReviewEligibility(roomId, req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a review' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  create(
    @Param('roomId') roomId: string,
    @Req() req: any,
    @Ip() ip: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.create(roomId, req.user.id, dto, ip);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a review' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  update(
    @Param('id') id: string,
    @Req() req: any,
    @Ip() ip: string,
    @Body() dto: UpdateReviewDto,
  ) {
    return this.reviewsService.update(id, req.user.id, dto, ip);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a review' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  remove(@Param('id') id: string, @Req() req: any) {
    return this.reviewsService.remove(id, req.user.id, req.user);
  }

  // REQ: FR-TRUST-002 (một bên tự xác nhận đã thuê khi không có hợp đồng)
  @Post(':id/confirm-rental')
  @ApiOperation({ summary: 'One party confirms the rental happened' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  confirmRental(@Param('id') id: string, @Req() req: any) {
    return this.reviewsService.confirmRental(id, req.user.id);
  }

  // REQ: BR-TRUST-003 (thu hồi xác minh, lưu vết, không xoá đánh giá)
  @Post(':id/revoke-rental')
  @ApiOperation({ summary: 'Revoke rental verification (moderator)' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  revokeRental(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: RevokeRentalDto,
  ) {
    return this.reviewsService.revokeRental(id, req.user, dto.reason);
  }
}

/**
 * Đánh giá đang chờ **chủ phòng** xác nhận đã thuê (`ENG-020`, `SCR-DASH-01`).
 *
 * **Vì sao cần route riêng:** `POST /rooms/:roomId/reviews/:id/confirm-rental` đã
 * có, nhưng chủ phòng không có cách nào biết đánh giá nào đang chờ mình — nên
 * mọi đánh giá nằm ở `CONTACTED` vĩnh viễn và huy hiệu "đã thuê"
 * (`BR-TRUST-002`) gần như không bao giờ xuất hiện.
 *
 * Đặt ở controller không có prefix `:roomId` vì câu hỏi là "trên **mọi** tin của
 * tôi, cái nào đang chờ" — không phải của một tin cụ thể.
 */
@ApiTags('Reviews')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('reviews/rental-pending')
export class PendingRentalController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary: 'Reviews on my rooms waiting for rental confirmation',
  })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  list(@Req() req: any, @Query('limit') limit?: string) {
    const parsed = Number(limit);
    return listPendingRentalConfirmations(this.prisma, req.user, {
      limit: Number.isFinite(parsed) && parsed > 0 ? parsed : undefined,
    });
  }
}
