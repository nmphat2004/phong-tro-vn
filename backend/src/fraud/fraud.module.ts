import { Module } from '@nestjs/common';
import { FakeListingService } from './fake-listing.service';
import { FakeReviewService } from './fake-review.service';
import { FraudScoreService } from './fraud-score.service';
import { FraudController } from './fraud.controller';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  providers: [FakeListingService, FakeReviewService, FraudScoreService],
  controllers: [FraudController],
  exports: [FakeListingService, FakeReviewService, FraudScoreService],
})
export class FraudModule {}
