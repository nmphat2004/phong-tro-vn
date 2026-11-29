import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { PriceEstimateService } from './price-estimate.service';

/** Số liệu đầu vào để lưu kết quả ước lượng (do `analytics` hoặc job cung cấp). */
export class SavePriceEstimateDto {
  // Có decorator thì `whitelist: true` của ValidationPipe mới giữ lại trường;
  // thiếu decorator là trường bị bóc sạch và service nhận `undefined`.
  @ApiProperty({ example: '3500000.00' })
  @IsString()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/, {
    message: 'Giá ước lượng phải là chuỗi số thập phân',
  })
  estimatedPrice: string;

  @ApiProperty({ example: '3000000.00' })
  @IsString()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  minPrice: string;

  @ApiProperty({ example: '4000000.00' })
  @IsString()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  maxPrice: string;

  @ApiProperty({ example: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sampleSize: number;

  @ApiProperty({ required: false, example: '3500000.00' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  roomPrice?: string;
}

/**
 * Huy hiệu giá hợp lý trên tin (`FR-PRICE-004`).
 *
 * Đặt ở module `analytics` vì đây là kết quả của mô hình ước lượng, nhưng path
 * là `/rooms/:id/price-badge` để web đọc cùng chỗ với dữ liệu tin.
 */
@ApiTags('Rooms')
@Controller('rooms/:id/price-badge')
export class PriceBadgeController {
  constructor(private priceEstimateService: PriceEstimateService) {}

  // REQ: BR-PRICE-009 (kèm số mẫu, ngày tính, câu miễn trừ),
  //      BR-PRICE-010 (dưới 5 mẫu thì không hiện huy hiệu)
  @Get()
  @ApiOperation({ summary: 'Fair-price badge for a room' })
  getBadge(@Param('id') id: string) {
    return this.priceEstimateService.getBadge(id);
  }
}

/** Ghi kết quả ước lượng — job đêm hoặc admin tính tay. */
@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtGuard, AdminGuard)
@Controller('analytics/price-estimates')
export class PriceEstimateWriteController {
  constructor(private priceEstimateService: PriceEstimateService) {}

  // REQ: FR-PRICE-004 (lưu để không tính lại mỗi lần xem tin)
  @Post(':roomId')
  @ApiOperation({ summary: 'Save a price estimate for a room (admin/job)' })
  save(@Param('roomId') roomId: string, @Body() dto: SavePriceEstimateDto) {
    return this.priceEstimateService.save({ roomId, ...dto });
  }
}
