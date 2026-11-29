import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { RoomsService } from './rooms.service';
import { RoomCostService, type CostItemDto } from './rooms.cost.service';
import { MAX_DRAFT_IMAGES, RoomDraftService } from './rooms.draft.service';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PriceEstimateService } from '../analytics/price-estimate.service';
import {
  ChangeRoomStatusDto,
  CreateRoomDto,
  SearchRoomDto,
  UpdateRoomDto,
} from './dto/room.dto';
import { CreateMeterReadingDto } from './dto/meter-reading.dto';
import { parseCompareIds } from './rooms.compare';
import { JwtGuard } from 'src/auth/guards/jwt.guard';
import { LandlordGuard } from 'src/auth/guards/landlord.guard';

@ApiTags('Rooms')
@Controller('rooms')
export class RoomsController {
  constructor(
    private roomsService: RoomsService,
    private costService: RoomCostService,
    private draftService: RoomDraftService,
    // `ENG-026`: huy hiệu giá cho cả trang danh sách trong một lượt
    private priceEstimateService: PriceEstimateService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Search and filter rooms' })
  findAll(@Query() query: SearchRoomDto) {
    return this.roomsService.findAll(query);
  }

  @Get('my-rooms')
  @ApiOperation({ summary: 'Get my rooms (landlord)' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard, LandlordGuard)
  getMyRomms(@Req() req: any) {
    return this.roomsService.findByOwner(req.user.id);
  }

  // REQ: FR-ROOM-011 (màn /post hiện "còn 3/10 tin")
  @Get('quota')
  @ApiOperation({ summary: 'My listing quota by verification level' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard, LandlordGuard)
  getQuota(@Req() req: any) {
    return this.roomsService.getQuota(req.user.id);
  }

  // REQ: FR-REC-009, BR-REC-005 (không so tin đã ẩn/xoá; báo rõ phòng nào mất)
  @Get('compare')
  @ApiOperation({ summary: 'Compare up to 4 rooms' })
  compare(
    @Query('ids') ids: string,
    @Query('workplaceLat') workplaceLat?: string,
    @Query('workplaceLng') workplaceLng?: string,
  ) {
    const parsed = parseCompareIds(ids ?? '');
    const lat = Number(workplaceLat);
    const lng = Number(workplaceLng);

    return this.roomsService.compare(
      parsed,
      Number.isFinite(lat) && Number.isFinite(lng)
        ? { lat, lng }
        : { lat: null, lng: null },
    );
  }

  @Get('amenities')
  @ApiOperation({ summary: 'Get all available amenities' })
  findAllAmenities() {
    return this.roomsService.findAllAmenities();
  }

  /**
   * Soạn **bản nháp** tin đăng từ ảnh (`FR-ROOM-012`, `ENG-038`).
   *
   * `BR-ROOM-013` / `ADR-012`: máy chỉ đề xuất, chủ phòng sửa rồi tự bấm đăng —
   * route này **không** tạo tin và **không** lưu ảnh.
   *
   * `BR-DATA-011`: ảnh được gửi sang Google Gemini, nên siết tần suất để một
   * tài khoản không đốt hạn mức gọi mô hình của cả hệ thống.
   */
  @Post('draft-from-images')
  @ApiOperation({
    summary: 'Draft a listing from photos (AI, never publishes)',
  })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @UseGuards(JwtGuard, LandlordGuard)
  // API-008: mỗi lần soạn là một lượt gọi mô hình có phí
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FilesInterceptor('files', MAX_DRAFT_IMAGES, {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  draftFromImages(@UploadedFiles() files: Express.Multer.File[]) {
    return this.draftService.draftFromImages(files);
  }

  /**
   * Huy hiệu giá cho **nhiều tin** trong một lượt (`FR-PRICE-004`, `ENG-026`).
   *
   * **Phải khai trước `@Get(':id')`.** Nest khớp route theo thứ tự đăng ký; đặt
   * sau thì `/rooms/price-badges` bị `:id` nuốt và trả 404 "Room not found" —
   * đúng lỗi đã gặp khi đặt route này ở `analytics` (module khởi tạo sau
   * `RoomsModule`).
   *
   * Vì sao cần: trang danh sách hiện 12 tin; gọi endpoint lẻ 12 lần là 12 request
   * cho một màn, còn không gọi thì huy hiệu chỉ có ở trang chi tiết — đúng lúc
   * người thuê cần biết nhất là khi đang lướt danh sách.
   */
  @Get('price-badges')
  @ApiOperation({ summary: 'Fair-price badges for multiple rooms (batch)' })
  @ApiQuery({
    name: 'ids',
    required: true,
    description: 'Danh sách roomId ngăn bằng dấu phẩy (tối đa 50)',
    example: 'uuid-1,uuid-2',
  })
  getPriceBadges(@Query('ids') ids?: string) {
    const parsed = (ids ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    return this.priceEstimateService.getBadges(parsed);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get room detail' })
  findOne(@Param('id') id: string) {
    return this.roomsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtGuard, LandlordGuard)
  @ApiOperation({ summary: 'Create new room listing (Landlord only)' })
  @ApiBearerAuth()
  create(@Req() req: any, @Body() dto: CreateRoomDto) {
    return this.roomsService.create(req.user.id, dto);
  }

  @Put(':id')
  @UseGuards(JwtGuard, LandlordGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update room' })
  update(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateRoomDto) {
    return this.roomsService.update(id, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtGuard, LandlordGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete room' })
  remove(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.remove(id, req.user.id, req.user);
  }

  // REQ: BR-ROOM-005 (chủ phòng tự ẩn/hiện hoặc đánh dấu đã cho thuê)
  @Put(':id/status')
  @UseGuards(JwtGuard, LandlordGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Owner changes own room status (limited transitions)',
  })
  changeStatus(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: ChangeRoomStatusDto,
  ) {
    return this.roomsService.changeStatus(id, req.user.id, body.status);
  }

  // REQ: FR-LEASE-003 (chủ phòng ghi chỉ số điện/nước theo tháng)
  @Post(':id/meter-readings')
  @UseGuards(JwtGuard, LandlordGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record monthly meter reading (owner)' })
  createMeterReading(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: CreateMeterReadingDto,
  ) {
    return this.roomsService.recordMeterReading(id, req.user, dto);
  }

  @Get(':id/meter-readings')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List meter readings with consumption and charge' })
  getMeterReadings(@Param('id') id: string, @Req() req: any) {
    return this.roomsService.listMeterReadings(id, req.user);
  }

  // REQ: FR-MONEY-001, BR-MONEY-007 (tổng là KHOẢNG, kèm giả định)
  @Get(':id/cost-breakdown')
  @ApiOperation({ summary: 'Estimated monthly cost breakdown (range)' })
  getCostBreakdown(
    @Param('id') id: string,
    @Query('occupants') occupants?: string,
  ) {
    const parsed = Number(occupants);
    return this.costService.getBreakdown(
      id,
      Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
    );
  }

  // REQ: FR-MONEY-001 (chủ phòng khai các khoản chi phí của tin)
  @Put(':id/costs')
  @ApiOperation({ summary: 'Replace the cost items of my room (owner)' })
  @ApiBearerAuth()
  @UseGuards(JwtGuard, LandlordGuard)
  replaceCosts(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { items: CostItemDto[] },
  ) {
    return this.costService.replaceCostItems(
      id,
      req.user.id,
      req.user,
      body.items ?? [],
    );
  }

  @Post(':id/report')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Report a room (báo xấu)' })
  reportRoom(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { reason: string },
  ) {
    return this.roomsService.reportRoom(id, req.user.id, req.user, body.reason);
  }
}
