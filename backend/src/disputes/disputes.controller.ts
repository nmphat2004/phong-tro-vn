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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { DisputesService } from './disputes.service';
import {
  AdminDisputeQueryDto,
  OpenDisputeDto,
  ResolveDisputeDto,
} from './dto/dispute.dto';

/**
 * Khiếu nại (`FR-TRUST-001`).
 *
 * `BR-TRUST-009`: **không có endpoint xoá** — chỉ đóng. Cố ý không thêm.
 */
@ApiTags('Disputes')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('disputes')
export class DisputesController {
  constructor(private disputesService: DisputesService) {}

  @Post()
  @ApiOperation({ summary: 'Open a dispute with evidence' })
  open(@Req() req: any, @Body() dto: OpenDisputeDto) {
    return this.disputesService.open(req.user, dto);
  }

  @Get('mine')
  @ApiOperation({ summary: 'My disputes (opened by me or against me)' })
  findMine(@Req() req: any) {
    return this.disputesService.findMine(req.user);
  }
}

/** Hàng chờ khiếu nại của admin (`SCR-ADMIN-06`). */
@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtGuard, AdminGuard)
@Controller('admin/disputes')
export class AdminDisputesController {
  constructor(private disputesService: DisputesService) {}

  // REQ: BR-TRUST-007 (quá hạn xếp lên đầu để không bị bỏ quên)
  @Get()
  @ApiOperation({ summary: 'Dispute queue with SLA state' })
  findForAdmin(@Req() req: any, @Query() query: AdminDisputeQueryDto) {
    return this.disputesService.findForAdmin(req.user, query);
  }

  @Put(':id/review')
  @ApiOperation({ summary: 'Admin takes the dispute into review' })
  startReview(@Param('id') id: string, @Req() req: any) {
    return this.disputesService.startReview(id, req.user);
  }

  // REQ: BR-TRUST-008 (kết luận + căn cứ bắt buộc)
  @Put(':id/resolve')
  @ApiOperation({ summary: 'Resolve or dismiss with reason and basis' })
  resolve(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: ResolveDisputeDto,
  ) {
    return this.disputesService.resolve(id, req.user, dto);
  }
}
