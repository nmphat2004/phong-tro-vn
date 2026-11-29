import { Module } from '@nestjs/common';
import {
  AdminDisputesController,
  DisputesController,
} from './disputes.controller';
import { DisputesService } from './disputes.service';
import { NotificationsModule } from '../notifications/notifications.module';

/** Khiếu nại và nhật ký xử lý (`FR-TRUST-001`). */
@Module({
  // Báo hai bên khi có kết luận (`BR-TRUST-009`)
  imports: [NotificationsModule],
  controllers: [DisputesController, AdminDisputesController],
  providers: [DisputesService],
  exports: [DisputesService],
})
export class DisputesModule {}
