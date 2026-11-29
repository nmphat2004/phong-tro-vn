import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PrismaModule } from '../prisma/prisma.module';
import { UserModule } from '../users/users.module';
import { FraudModule } from '../fraud/fraud.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  // `AuthModule` để lấy `JwtStrategy` và xoá cache khi khoá tài khoản (`ENG-040`)
  imports: [PrismaModule, UserModule, FraudModule, AuthModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
