import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UtilityBenchmarkKind } from '@prisma/client';
import { UtilityBenchmarkService } from './utility-benchmark.service';

/**
 * Chuẩn điện nước theo quận (`FR-MONEY-003`).
 *
 * Công khai, không cần đăng nhập: người đang tìm phòng cần biết mặt bằng đơn
 * giá trước khi hỏi chủ — đó chính là mục đích của tính năng.
 */
@ApiTags('Analytics')
@Controller('analytics/utility-benchmark')
export class UtilityBenchmarkController {
  constructor(private benchmarkService: UtilityBenchmarkService) {}

  // REQ: BR-MONEY-011 (chỉ công bố khi n >= 30), BR-DATA-009 (ẩn danh)
  @Get()
  @ApiOperation({ summary: 'Utility price benchmark of a district' })
  @ApiQuery({ name: 'district', required: true, example: 'Quận 1' })
  @ApiQuery({
    name: 'kind',
    required: false,
    enum: ['ELECTRICITY', 'WATER'],
    example: 'ELECTRICITY',
  })
  @ApiQuery({
    name: 'price',
    required: false,
    description: 'Đơn giá cần so với mặt bằng (đ/kWh hoặc đ/m³)',
    example: '4000',
  })
  get(
    @Query('district') district: string,
    @Query('kind') kind?: string,
    @Query('price') price?: string,
  ) {
    const resolvedKind: UtilityBenchmarkKind =
      kind === 'WATER' ? 'WATER' : 'ELECTRICITY';

    return this.benchmarkService.getBenchmark(
      district ?? '',
      resolvedKind,
      price,
    );
  }
}
