import { Module } from '@nestjs/common';
import { TrustController, TrustRecomputeController } from './trust.controller';
import { TrustService } from './trust.service';
import { MaintenanceJob } from './maintenance.job';
import { AnalyticsModule } from '../analytics/analytics.module';
import { RecommendationModule } from '../recommendation/recommendation.module';

/**
 * Điểm uy tín chủ phòng (`FR-TRUST-003`) và job đêm (`FR-PRICE-004`).
 *
 * Job cần `PriceEstimateService` nên module này import `AnalyticsModule`.
 */
@Module({
  imports: [AnalyticsModule, RecommendationModule],
  controllers: [TrustController, TrustRecomputeController],
  providers: [TrustService, MaintenanceJob],
  exports: [TrustService, MaintenanceJob],
})
export class TrustModule {}
