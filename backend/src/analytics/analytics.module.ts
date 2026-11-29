import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import {
  PriceBadgeController,
  PriceEstimateWriteController,
} from './price-badge.controller';
import { PriceEstimateService } from './price-estimate.service';
import { UtilityBenchmarkController } from './utility-benchmark.controller';
import { CommuteController } from './commute.controller';
import { SchoolsController } from './schools.controller';
import { SchoolsService } from './schools.service';
import { UtilityBenchmarkService } from './utility-benchmark.service';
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
    UtilityBenchmarkController,
    CommuteController,
    SchoolsController,
  ],
  providers: [
    SeasonalService,
    NeighborhoodService,
    PriceEstimatorService,
    AiService,
    GeocodingService,
    PriceEstimateService,
    UtilityBenchmarkService,
    SchoolsService,
  ],
  exports: [
    SeasonalService,
    NeighborhoodService,
    PriceEstimatorService,
    GeocodingService,
    AiService,
    PriceEstimateService,
    UtilityBenchmarkService,
    SchoolsService,
  ],
})
export class AnalyticsModule {}
