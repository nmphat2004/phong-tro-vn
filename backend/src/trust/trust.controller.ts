import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TrustService } from './trust.service';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { AdminGuard } from '../auth/guards/admin.guard';

/**
 * Điểm uy tín chủ phòng (`FR-TRUST-003`).
 *
 * Cố ý **công khai**, không cần đăng nhập: người tìm phòng cần xem được uy tín
 * của người cho thuê trước khi liên hệ. Điểm đã được tính sẵn nên đọc rẻ.
 */
@ApiTags('Trust')
@ApiBearerAuth()
@Controller('users/:id/trust')
export class TrustController {
  constructor(private trustService: TrustService) {}

  // REQ: BR-TRUST-006 (luôn kèm số mẫu và ngày tính; thiếu mẫu thì không có điểm)
  @Get()
  @ApiOperation({ summary: 'Latest landlord trust score with components' })
  latest(@Param('id') id: string) {
    return this.trustService.latest(id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Trust score history' })
  history(@Param('id') id: string) {
    return this.trustService.history(id);
  }
}

/**
 * Tính lại điểm — dùng cho job đêm và cho admin kiểm tay.
 *
 * **Lỗ đã sửa (`ENG-042`):** controller này từng dùng `@UseGuards()` **rỗng** —
 * đó là decorator không có tham số, **không chặn gì cả**. Hệ quả: bất kỳ ai trên
 * Internet cũng gọi được `GET /trust/recompute/<id bất kỳ>`, không cần đăng nhập,
 * và mỗi lần gọi là một lần server **chạy mô hình tính điểm** (đọc đánh giá, tin
 * nhắn, phiếu sửa chữa rồi ghi bảng). Đó là đòn tấn công từ chối dịch vụ miễn
 * phí: chỉ cần vòng lặp gọi endpoint này.
 *
 * Nay yêu cầu đăng nhập **và** có năng lực kiểm duyệt (`ADR-011`).
 */
@ApiTags('Trust')
@ApiBearerAuth()
@UseGuards(JwtGuard, AdminGuard)
@Controller('trust')
export class TrustRecomputeController {
  constructor(private trustService: TrustService) {}

  // REQ: FR-TRUST-003 (job đêm tính điểm cho mỗi chủ phòng)
  @Get('recompute/:landlordId')
  @ApiOperation({ summary: 'Recompute one landlord trust score (admin)' })
  recompute(@Param('landlordId') landlordId: string) {
    return this.trustService.recompute(landlordId);
  }
}
