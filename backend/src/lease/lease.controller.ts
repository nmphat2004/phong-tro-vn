import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtGuard } from '../auth/guards/jwt.guard';
import {
  AddAmendmentDto,
  ChangeTicketStatusDto,
  CreateLeaseDto,
  CreateMoveInReportDto,
  CreateSettlementDto,
  CreateTicketDto,
  GenerateInvoiceDto,
} from './dto/lease.dto';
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

  // REQ: FR-LEASE-003 (hoá đơn điện nước theo tháng của hợp đồng)
  @Get(':id/invoices')
  @ApiOperation({ summary: 'List utility invoices of a lease' })
  listInvoices(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.listInvoices(id, req.user);
  }

  @Post(':id/invoices')
  @ApiOperation({
    summary: 'Generate utility invoice from meter readings (owner)',
  })
  generateInvoice(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: GenerateInvoiceDto,
  ) {
    return this.leaseService.generateInvoice(id, req.user, dto);
  }

  // REQ: ADR-019 (chỉ ghi nhận hai bên đã đối chiếu, không phải đã trả tiền)
  @Post('invoices/:invoiceId/confirm')
  @ApiOperation({ summary: 'One party confirms the invoice figures' })
  confirmInvoice(@Param('invoiceId') invoiceId: string, @Req() req: any) {
    return this.leaseService.confirmInvoice(invoiceId, req.user);
  }

  // REQ: FR-LEASE-002 (biên bản nhận phòng — chứng từ bắt buộc khi tất toán cọc)
  @Get(':id/move-in')
  @ApiOperation({ summary: 'Get the move-in report of a lease' })
  getMoveIn(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.getMoveIn(id, req.user);
  }

  @Post(':id/move-in')
  @ApiOperation({ summary: 'Create the move-in report (owner)' })
  createMoveIn(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: CreateMoveInReportDto,
  ) {
    return this.leaseService.createMoveIn(id, req.user, dto);
  }

  @Put('move-in/:reportId/confirm')
  @ApiOperation({ summary: 'One party confirms the move-in report' })
  confirmMoveIn(@Param('reportId') reportId: string, @Req() req: any) {
    return this.leaseService.confirmMoveIn(reportId, req.user);
  }

  // REQ: FR-LEASE-005 (tất toán trả phòng)
  @Get(':id/settlement')
  @ApiOperation({ summary: 'Get the settlement of a lease' })
  getSettlement(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.getSettlement(id, req.user);
  }

  @Post(':id/settlement')
  @ApiOperation({ summary: 'Create the settlement (owner)' })
  createSettlement(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: CreateSettlementDto,
  ) {
    return this.leaseService.createSettlement(id, req.user, dto);
  }

  // REQ: BR-LEASE-013 (còn khiếu nại mở thì chưa chốt được)
  @Put('settlements/:settlementId/confirm')
  @ApiOperation({ summary: 'One party confirms the settlement' })
  confirmSettlement(
    @Param('settlementId') settlementId: string,
    @Req() req: any,
  ) {
    return this.leaseService.confirmSettlement(settlementId, req.user);
  }

  // REQ: FR-LEASE-004 (phiếu sửa chữa)
  @Get(':id/tickets')
  @ApiOperation({ summary: 'List maintenance tickets of a lease' })
  findTickets(@Param('id') id: string, @Req() req: any) {
    return this.leaseService.findTickets(id, req.user);
  }

  @Post(':id/tickets')
  @ApiOperation({ summary: 'Open a maintenance ticket (renter)' })
  openTicket(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: CreateTicketDto,
  ) {
    return this.leaseService.openTicket(id, req.user, dto);
  }

  // REQ: BR-LEASE-011 (mọi đổi trạng thái ghi nhật ký)
  @Put('tickets/:ticketId/status')
  @ApiOperation({ summary: 'Change a ticket status' })
  changeTicketStatus(
    @Param('ticketId') ticketId: string,
    @Req() req: any,
    @Body() dto: ChangeTicketStatusDto,
  ) {
    return this.leaseService.changeTicketStatus(ticketId, req.user, dto);
  }
}

/** Hàng chờ phiếu sửa chữa của chủ phòng (`SCR-DASH-02`). */
@ApiTags('Lease')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('tickets')
export class LandlordTicketsController {
  constructor(private leaseService: LeaseService) {}

  // REQ: BR-LEASE-012 (phiếu quá hạn xếp lên đầu)
  @Get('mine')
  @ApiOperation({ summary: 'My open maintenance tickets (landlord)' })
  findMine(@Req() req: any) {
    return this.leaseService.findMyTickets(req.user);
  }
}
