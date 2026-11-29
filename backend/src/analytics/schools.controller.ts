import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SchoolsService } from './schools.service';

/**
 * Trường học gần một toạ độ (`FR-SEARCH-002`).
 *
 * Công khai: người tìm phòng theo trường thường chưa có tài khoản.
 *
 * `BR-SEARCH-003`: response ghi rõ nguồn **OpenStreetMap**.
 */
@ApiTags('Analytics')
@Controller('analytics/schools')
export class SchoolsController {
  constructor(private schoolsService: SchoolsService) {}

  @Get()
  @ApiOperation({ summary: 'Schools near a coordinate (OpenStreetMap)' })
  @ApiQuery({ name: 'lat', required: true, example: '10.7769' })
  @ApiQuery({ name: 'lng', required: true, example: '106.7009' })
  @ApiQuery({ name: 'limit', required: false, example: '10' })
  get(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = Number(limit);

    return this.schoolsService.getNearSchools(
      Number(lat),
      Number(lng),
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10,
    );
  }
}
