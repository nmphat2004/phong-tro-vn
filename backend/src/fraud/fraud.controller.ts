import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FakeListingResult, FakeListingService } from './fake-listing.service';
import { FakeReviewService } from './fake-review.service';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { AdminGuard } from '../auth/guards/admin.guard';

// REQ: BR-ADMIN-001, ENG-013
@ApiTags('Fraud Detection')
@Controller('fraud')
@UseGuards(JwtGuard, AdminGuard)
@ApiBearerAuth()
export class FraudController {
  constructor(
    private fakeListingService: FakeListingService,
    private fakeReviewService: FakeReviewService,
  ) {}

  // Admin phân tích tin đăng
  @Get('listing/:roomId')
  @ApiOperation({ summary: 'Analyze a room listing for fraud signals' })
  analyzeListing(@Param('roomId') roomId: string): Promise<FakeListingResult> {
    return this.fakeListingService.analyzeRoom(roomId, false);
  }
}
