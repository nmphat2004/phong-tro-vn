import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { AddAmendmentDto, CreateLeaseDto } from './dto/lease.dto';
import { LeaseService } from './lease.service';

/**
 * Hợp đồng thuê (`FR-LEASE-001`).
 *
 * Quyền theo năng lực (`ADR-011`): ai là bên của hợp đồng thì xem được — kiểm
 * trong service (`findLeaseForActor`), không rẽ nhánh theo tên vai trò.
 */
@ApiTags('Lease')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('lease')
export class LeaseController {
  constructor(private leaseService: LeaseService) {}

  // REQ: FR-LEASE-001 (chủ phòng lập hợp đồng cho người thuê)
  @Post()
  @ApiOperation({ summary: 'Create lease contract from a room (owner)' })
  create(@Req() req: any, @Body() dto: CreateLeaseDto) {
    return this.leaseService.create(req.user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'My lease contracts (as landlord or renter)' })
  findMine(@Req() req: any) {
    return this.leaseService.findMine(req.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one lease contract' })
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.findOne(id, req.user);
  }

  // REQ: BR-LEASE-004 (một bên xác nhận ký; đủ hai bên thì khoá)
  @Post(':id/sign')
  @ApiOperation({ summary: 'One party confirms signing' })
  sign(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.sign(id, req.user);
  }

  // REQ: BR-LEASE-004 (đổi hợp đồng đã ký thì làm phụ lục, giữ bản cũ)
  @Post(':id/amendments')
  @ApiOperation({ summary: 'Add an amendment to a signed contract' })
  addAmendment(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: AddAmendmentDto,
  ) {
    return this.leaseService.addAmendment(id, req.user, dto);
  }

  // REQ: ADR-019 (chỉ tải PDF và ký ngoài đời, không thanh toán trực tuyến)
  @Get(':id/pdf')
  @ApiOperation({ summary: 'Download lease contract as PDF' })
  async downloadPdf(
    @Param('id') id: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const pdf = await this.leaseService.buildPdf(id, req.user);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="hop-dong-${id}.pdf"`,
      'Content-Length': String(pdf.length),
    });
    res.end(pdf);
  }
}
