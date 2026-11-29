import { Module } from '@nestjs/common';
import { LeaseController, LandlordTicketsController } from './lease.controller';
import { LeaseService } from './lease.service';

/** Hợp đồng thuê và phụ lục (`FR-LEASE-001`). */
@Module({
  controllers: [LeaseController, LandlordTicketsController],
  providers: [LeaseService],
  exports: [LeaseService],
})
export class LeaseModule {}
