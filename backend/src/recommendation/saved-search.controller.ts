import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { SavedSearchService } from './saved-search.service';

export class CreateSavedSearchDto {
  @ApiProperty({ example: 'Phòng Quận 1 dưới 4 triệu' })
  @IsString()
  @IsNotEmpty()
  name: string;

  // REQ: BR-REC-004 — bộ lọc dạng JSONB, service lọc theo danh sách trắng
  @ApiProperty({
    example: { selectedDistrict: 'Quận 1', maxPrice: '4000000.00' },
  })
  @IsObject()
  filters: Record<string, unknown>;
}

export class ToggleSavedSearchDto {
  @ApiProperty({ example: false })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

/**
 * Lưu bộ lọc tìm kiếm (`FR-REC-008`).
 *
 * `BR-REC-003`: cảnh báo tối đa một lần/ngày/bộ lọc, gộp nhiều phòng.
 * `BR-REC-004`: chỉ báo tin đã duyệt.
 */
@ApiTags('SavedSearches')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('saved-searches')
export class SavedSearchController {
  constructor(private service: SavedSearchService) {}

  @Get()
  @ApiOperation({ summary: 'My saved searches' })
  findMine(@Req() req: any) {
    return this.service.findMine(req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Save the current search filters' })
  create(@Req() req: any, @Body() dto: CreateSavedSearchDto) {
    return this.service.create(req.user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete one of my saved searches' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.service.remove(id, req.user.id);
  }

  @Put(':id/toggle')
  @ApiOperation({ summary: 'Turn alerts on/off for a saved search' })
  toggle(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: ToggleSavedSearchDto,
  ) {
    return this.service.toggle(id, req.user.id, dto.enabled ?? true);
  }
}
