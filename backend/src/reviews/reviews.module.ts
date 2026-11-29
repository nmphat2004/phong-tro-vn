import { Module } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { ReviewsController } from './reviews.controller';
import {
  ReviewAnswerController,
  ReviewQaController,
} from './review-qa.controller';
import { FraudModule } from '../fraud/fraud.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [FraudModule, AnalyticsModule, NotificationsModule],
  controllers: [ReviewsController, ReviewQaController, ReviewAnswerController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
