import { Injectable } from '@nestjs/common';
import { TicketStatus } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { AddAmendmentDto, CreateLeaseDto } from './dto/lease.dto';
import {
  addLeaseAmendment,
  createLease,
  findLeaseForActor,
  signLease,
  type LeaseActor,
} from './lease.rules';
import { buildLeasePdf, type LeasePdfData } from './lease.pdf';
import { confirmInvoice, generateInvoice, listInvoices } from './lease.invoice';
import {
  confirmMoveInReport,
  createMoveInReport,
  getMoveInReport,
  type CreateMoveInReportInput,
} from './lease.move-in';
import {
  confirmSettlement,
  createSettlement,
  getSettlement,
  type CreateSettlementInput,
} from './lease.settlement';
import {
  changeTicketStatus,
  listLandlordTickets,
  listTickets,
  openTicket,
  type CreateTicketInput,
} from './lease.ticket';

/** Service mỏng: nghiệp vụ ở `lease.rules.ts`, PDF ở `lease.pdf.ts`. */
@Injectable()
export class LeaseService {
  constructor(private prisma: PrismaService) {}

  // REQ: FR-LEASE-001, BR-LEASE-008 (mọi số tiền chép từ Room)
  async create(actor: LeaseActor, dto: CreateLeaseDto) {
    return createLease(this.prisma, actor, dto);
  }

  async findOne(contractId: string, actor: LeaseActor) {
    return findLeaseForActor(this.prisma, contractId, actor);
  }

  // REQ: FR-LEASE-001, BR-LEASE-004 (đủ hai bên xác nhận thì khoá, không sửa)
  async sign(contractId: string, actor: LeaseActor) {
    return signLease(this.prisma, contractId, actor);
  }

  async addAmendment(
    contractId: string,
    actor: LeaseActor,
    dto: AddAmendmentDto,
  ) {
    return addLeaseAmendment(this.prisma, contractId, actor, dto);
  }

  /**
   * Hợp đồng của tôi: chủ phòng thấy hợp đồng mình lập, người thuê thấy hợp
   * đồng mình là bên thuê.
   */
  async findMine(actor: LeaseActor) {
    const contracts = await this.prisma.leaseContract.findMany({
      where: {
        OR: [{ landlordId: actor.id }, { renterId: actor.id }],
      },
      include: {
        room: { select: { id: true, title: true, address: true } },
        landlord: { select: { id: true, fullName: true } },
        renter: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return contracts.map((contract) => ({
      ...contract,
      monthlyRent: contract.monthlyRent.toFixed(2),
      deposit: contract.deposit.toFixed(2),
    }));
  }

  /** Dựng dữ liệu PDF từ hợp đồng đã kiểm quyền. */
  async buildPdf(contractId: string, actor: LeaseActor): Promise<Buffer> {
    const contract = await findLeaseForActor(this.prisma, contractId, actor);

    const terms = Array.isArray(contract.terms)
      ? (contract.terms as string[])
      : [];

    const data: LeasePdfData = {
      contractId: contract.id,
      status: contract.status,
      roomTitle: contract.room.title,
      roomAddress: contract.room.address,
      roomArea: contract.room.area,
      landlordName: contract.landlord.fullName ?? '',
      landlordEmail: contract.landlord.email,
      renterName: contract.renter.fullName ?? '',
      renterEmail: contract.renter.email,
      startDate: contract.startDate,
      endDate: contract.endDate,
      months: contract.months,
      occupants: contract.occupants,
      monthlyRent: contract.monthlyRent.toFixed(2),
      deposit: contract.deposit.toFixed(2),
      electricityCost: contract.electricityCost.toFixed(2),
      waterCost: contract.waterCost.toFixed(2),
      waterChargeType: contract.waterChargeType,
      terms,
      signedByLandlordAt: contract.signedByLandlordAt,
      signedByRenterAt: contract.signedByRenterAt,
      createdAt: contract.createdAt,
    };

    return buildLeasePdf(data);
  }

  // REQ: FR-LEASE-003 (hoá đơn điện nước theo tháng)
  async listInvoices(leaseId: string, actor: LeaseActor) {
    return listInvoices(this.prisma, leaseId, actor);
  }

  async generateInvoice(
    leaseId: string,
    actor: LeaseActor,
    input: { period: string; note?: string },
  ) {
    return generateInvoice(this.prisma, leaseId, actor, input);
  }

  async confirmInvoice(invoiceId: string, actor: LeaseActor) {
    return confirmInvoice(this.prisma, invoiceId, actor);
  }

  // REQ: FR-LEASE-002 (biên bản nhận phòng — chứng từ để tất toán cọc)
  async createMoveIn(
    leaseId: string,
    actor: LeaseActor,
    input: CreateMoveInReportInput,
  ) {
    return createMoveInReport(this.prisma, leaseId, actor, input);
  }

  async getMoveIn(leaseId: string, actor: LeaseActor) {
    return getMoveInReport(this.prisma, leaseId, actor);
  }

  async confirmMoveIn(reportId: string, actor: LeaseActor) {
    return confirmMoveInReport(this.prisma, reportId, actor);
  }

  // REQ: FR-LEASE-005 (tất toán trả phòng, chặn trừ vô căn cứ)
  async createSettlement(
    leaseId: string,
    actor: LeaseActor,
    input: CreateSettlementInput,
  ) {
    return createSettlement(this.prisma, leaseId, actor, input);
  }

  async getSettlement(leaseId: string, actor: LeaseActor) {
    return getSettlement(this.prisma, leaseId, actor);
  }

  async confirmSettlement(settlementId: string, actor: LeaseActor) {
    return confirmSettlement(this.prisma, settlementId, actor);
  }

  // REQ: FR-LEASE-004 (phiếu sửa chữa có hạn và có lịch sử)
  async openTicket(
    leaseId: string,
    actor: LeaseActor,
    input: CreateTicketInput,
  ) {
    return openTicket(this.prisma, leaseId, actor, input);
  }

  async findTickets(leaseId: string, actor: LeaseActor) {
    return listTickets(this.prisma, leaseId, actor);
  }

  async findMyTickets(actor: LeaseActor) {
    return listLandlordTickets(this.prisma, actor);
  }

  async changeTicketStatus(
    ticketId: string,
    actor: LeaseActor,
    input: { status: TicketStatus; note?: string; scheduledFor?: string },
  ) {
    return changeTicketStatus(this.prisma, ticketId, actor, input);
  }
}
