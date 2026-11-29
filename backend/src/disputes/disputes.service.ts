import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AdminDisputeQueryDto,
  OpenDisputeDto,
  ResolveDisputeDto,
} from './dto/dispute.dto';
import {
  listAdminDisputes,
  listMyDisputes,
  openDispute,
  resolveDispute,
  startReview,
  type DisputeActor,
} from './disputes.rules';
import { notifyDisputeResolved } from './disputes.notify';

/** Service mỏng: nghiệp vụ ở `disputes.rules.ts`. */
@Injectable()
export class DisputesService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  // REQ: FR-TRUST-001, BR-TRUST-007 (hạn 48 giờ gán ngay lúc mở)
  async open(actor: DisputeActor, dto: OpenDisputeDto) {
    return openDispute(this.prisma, actor, dto);
  }

  async findMine(actor: DisputeActor) {
    return listMyDisputes(this.prisma, actor);
  }

  async findForAdmin(actor: DisputeActor, query: AdminDisputeQueryDto) {
    return listAdminDisputes(this.prisma, actor, {
      status: query.status,
      onlyOverdue: query.onlyOverdue,
      page: query.page,
      limit: query.limit,
    });
  }

  async startReview(disputeId: string, actor: DisputeActor) {
    return startReview(this.prisma, disputeId, actor);
  }

  // REQ: BR-TRUST-008 (kết luận + căn cứ bắt buộc)
  // REQ: BR-TRUST-009, FR-TRUST-001 (báo cả hai bên khi có kết luận)
  async resolve(
    disputeId: string,
    actor: DisputeActor,
    dto: ResolveDisputeDto,
  ) {
    const resolved = await resolveDispute(this.prisma, disputeId, actor, dto);

    // Gửi SAU khi kết luận đã ghi: thông báo hỏng không được làm hỏng việc đóng
    await notifyDisputeResolved(this.prisma, this.notifications, disputeId);

    return resolved;
  }
}
