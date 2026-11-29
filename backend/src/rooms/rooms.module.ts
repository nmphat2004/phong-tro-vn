import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomCostService } from './rooms.cost.service';
import { RoomDraftService } from './rooms.draft.service';
import { RoomsController } from './rooms.controller';
import { UploadModule } from 'src/upload/upload.module';
import { GeocodingService } from '../analytics/geocoding.service';
import { AnalyticsModule } from '../analytics/analytics.module';
import { FraudModule } from '../fraud/fraud.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  // `AnalyticsModule` để lấy `AiService` đã cấu hình sẵn (ENG-038). Không khai
  // lại `AiService` ở `providers`: hai bản sao sẽ xoay vòng API key độc lập và
  // cache ảnh không dùng chung.
  imports: [UploadModule, FraudModule, NotificationsModule, AnalyticsModule],
  controllers: [RoomsController],
  providers: [
    RoomsService,
    GeocodingService,
    RoomCostService,
    RoomDraftService,
  ],
  exports: [RoomsService],
})
export class RoomsModule {}
