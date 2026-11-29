import { Module } from '@nestjs/common';
import { RecommendationService } from './recommendation.service';
import { SavedSearchController } from './saved-search.controller';
import { SavedSearchService } from './saved-search.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { RecommendationController } from './recommendation.controller';

@Module({
  imports: [NotificationsModule],
  providers: [RecommendationService, SavedSearchService],
  controllers: [RecommendationController, SavedSearchController],
  exports: [RecommendationService, SavedSearchService],
})
export class RecommendationModule {}
