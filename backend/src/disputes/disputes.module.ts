import { Module } from '@nestjs/common';
import {
  AdminDisputesController,
  DisputesController,
} from './disputes.controller';
import { DisputesService } from './disputes.service';

/** Khiếu nại và nhật ký xử lý (`FR-TRUST-001`). */
@Module({
  controllers: [DisputesController, AdminDisputesController],
  providers: [DisputesService],
  exports: [DisputesService],
})
export class DisputesModule {}
