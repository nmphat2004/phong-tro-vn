import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { UserModule } from './users/users.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ConfigModule } from '@nestjs/config';
import { UploadModule } from './upload/upload.module';
import { RoomsModule } from './rooms/rooms.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ChatModule } from './chat/chat.module';
import { RecommendationModule } from './recommendation/recommendation.module';
import { FraudModule } from './fraud/fraud.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AdminModule } from './admin/admin.module';
import { LeaseModule } from './lease/lease.module';
import { DisputesModule } from './disputes/disputes.module';
import { TrustModule } from './trust/trust.module';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    // FR-TRUST-003 + FR-PRICE-004: job đêm tính lại điểm uy tín và ước lượng giá
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true }),
    // API-008: chặn dò mật khẩu/OTP. Mặc định 100 request/phút mỗi IP cho mọi
    // route; route nhạy cảm (`login`, `forgot-password`) siết riêng bằng
    // `@Throttle` ở controller.
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 100,
      },
    ]),
    UserModule,
    PrismaModule,
    AuthModule,
    UploadModule,
    RoomsModule,
    ReviewsModule,
    ChatModule,
    RecommendationModule,
    FraudModule,
    NotificationsModule,
    AnalyticsModule,
    AdminModule,
    LeaseModule,
    DisputesModule,
    TrustModule,
  ],
  providers: [
    // REQ: API-008 (giới hạn tần suất toàn cục)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
