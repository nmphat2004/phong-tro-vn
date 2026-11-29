import { Module } from '@nestjs/common';
import { TrustController, TrustRecomputeController } from './trust.controller';
import { TrustService } from './trust.service';

/** Điểm uy tín chủ phòng (`FR-TRUST-003`). */
@Module({
  controllers: [TrustController, TrustRecomputeController],
  providers: [TrustService],
  exports: [TrustService],
})
export class TrustModule {}
