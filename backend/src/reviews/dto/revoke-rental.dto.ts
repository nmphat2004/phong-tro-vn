import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

/** Lý do thu hồi xác minh đã thuê (`BR-TRUST-003`). */
export class RevokeRentalDto {
  // Lý do bắt buộc: thu hồi huy hiệu là kết luận về hành vi người khác, phải
  // ghi lại được vì sao (`BR-TRUST-003`).
  @ApiProperty({
    example: 'Hai bên xác nhận chưa từng ký hợp đồng thuê',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10, { message: 'Lý do thu hồi phải ghi rõ, ít nhất 10 ký tự' })
  reason: string;
}
