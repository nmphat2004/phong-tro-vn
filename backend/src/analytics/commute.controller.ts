import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { estimateCommute, periodForHour } from './commute';

/**
 * Ước lượng thời gian đi làm (`FR-SEARCH-001`).
 *
 * Công khai: người đang tìm phòng chưa có tài khoản vẫn cần biết đi làm bao xa.
 *
 * `BR-SEARCH-002`: **không gọi dịch vụ chỉ đường có phí** — toàn bộ tính từ toạ
 * độ đã có, không gọi Google/Mapbox Directions.
 */
@ApiTags('Analytics')
@Controller('analytics/commute')
export class CommuteController {
  // REQ: BR-SEARCH-001 (luôn trả cờ isEstimate + câu giải thích)
  @Get()
  @ApiOperation({ summary: 'Estimate commute time between two points' })
  @ApiQuery({ name: 'fromLat', required: true, example: '10.7769' })
  @ApiQuery({ name: 'fromLng', required: true, example: '106.7009' })
  @ApiQuery({ name: 'toLat', required: true, example: '10.7295' })
  @ApiQuery({ name: 'toLng', required: true, example: '106.7215' })
  @ApiQuery({
    name: 'hour',
    required: false,
    description: 'Giờ dự kiến đi (0–23) để chọn tốc độ cao điểm/ngoài cao điểm',
    example: '7',
  })
  get(
    @Query('fromLat') fromLat: string,
    @Query('fromLng') fromLng: string,
    @Query('toLat') toLat: string,
    @Query('toLng') toLng: string,
    @Query('hour') hour?: string,
  ) {
    const parsedHour = Number(hour);
    const period = periodForHour(Number.isFinite(parsedHour) ? parsedHour : 7);

    return estimateCommute(
      { lat: Number(fromLat), lng: Number(fromLng) },
      { lat: Number(toLat), lng: Number(toLng) },
      period,
    );
  }
}
