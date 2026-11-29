import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import {
  PriceBadgeController,
  PriceEstimateWriteController,
} from './price-badge.controller';
import { PriceEstimateService } from './price-estimate.service';
import { SeasonalService } from './seasonal.service';
import { NeighborhoodService } from './neighborhood.service';
import { PriceEstimatorService } from './price-estimator.service';
import { AiService } from './ai.service';
import { GeocodingService } from './geocoding.service';

@Module({
  controllers: [
    AnalyticsController,
    PriceBadgeController,
    PriceEstimateWriteController,
  ],
  providers: [
    SeasonalService,
    NeighborhoodService,
    PriceEstimatorService,
    AiService,
    GeocodingService,
    PriceEstimateService,
  ],
  exports: [
    SeasonalService,
    NeighborhoodService,
    PriceEstimatorService,
    GeocodingService,
    AiService,
    PriceEstimateService,
  ],
})
export class AnalyticsModule {}
