import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RecommendationService } from './recommendation.service';
import { SavedSearchController } from './saved-search.controller';
import { SavedSearchService } from './saved-search.service';
import { RoommateController } from './roommate.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { RecommendationController } from './recommendation.controller';
import { RoommateChatGateway } from './roommate-chat.gateway';

@Module({
  imports: [
    NotificationsModule,
    // `ENG-036`: gateway xác thực token socket bằng cùng `JWT_SECRET` với
    // `AuthModule`; thiếu đăng ký này thì socket không verify được token.
    JwtModule.register({ secret: process.env.JWT_SECRET }),
  ],
  providers: [
    RecommendationService,
    SavedSearchService,
    // `ENG-036`: realtime cho chat ở ghép
    RoommateChatGateway,
  ],
  controllers: [
    RecommendationController,
    SavedSearchController,
    RoommateController,
  ],
  exports: [RecommendationService, SavedSearchService],
})
export class RecommendationModule {}
