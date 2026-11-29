import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomCostService } from './rooms.cost.service';
import { RoomsController } from './rooms.controller';
import { UploadModule } from 'src/upload/upload.module';
import { GeocodingService } from '../analytics/geocoding.service';
import { FraudModule } from '../fraud/fraud.module';

@Module({
  imports: [UploadModule, FraudModule],
  controllers: [RoomsController],
  providers: [RoomsService, GeocodingService, RoomCostService],
  exports: [RoomsService],
})
export class RoomsModule {}
