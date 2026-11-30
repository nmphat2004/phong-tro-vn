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
import { ThrottlerStorage } from '@nestjs/throttler';
import { RedisModule, REDIS_CLIENT } from './common/redis.module';
import { RedisThrottlerStorage } from './common/redis-throttler.storage';
import { HealthController } from './common/health.controller';
import { CronController } from './common/cron.controller';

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
    // API-008 + ENG-040: Redis tuỳ chọn — xem `common/redis.module.ts`
    RedisModule,
  ],
  controllers: [
    // ENG-042: `/health` để cron ngoài ping (không chạm CSDL)
    HealthController,
    // ENG-042: `/internal/cron/daily` để cron ngoài chạy job (có CRON_SECRET)
    CronController,
  ],
  providers: [
    // REQ: API-008 (giới hạn tần suất toàn cục)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // API-008: bộ đếm chia sẻ giữa các instance khi có `REDIS_URL`
    {
      provide: ThrottlerStorage,
      inject: [REDIS_CLIENT],
      useFactory: (
        client: ConstructorParameters<typeof RedisThrottlerStorage>[0],
      ) => new RedisThrottlerStorage(client),
    },
  ],
})
export class AppModule {}
