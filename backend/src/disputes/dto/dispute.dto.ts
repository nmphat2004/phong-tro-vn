import { ApiProperty } from '@nestjs/swagger';
import { DisputeCategory, DisputeStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class OpenDisputeDto {
  @ApiProperty({ required: false, description: 'Tin liên quan (nếu có)' })
  @IsOptional()
  @IsUUID()
  roomId?: string;

  @ApiProperty({ required: false, description: 'Bên bị khiếu nại' })
  @IsOptional()
  @IsUUID()
  againstUserId?: string;

  @ApiProperty({ enum: DisputeCategory, example: 'DEPOSIT_NOT_RETURNED' })
  @IsEnum(DisputeCategory)
  category: DisputeCategory;

  // REQ: BR-TRUST-008 (phải mô tả rõ, không gửi một câu cụt)
  @ApiProperty({
    example:
      'Tôi trả phòng ngày 20/11 nhưng đến nay chưa nhận lại tiền cọc 7.000.000đ.',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(30, { message: 'Mô tả phải ghi rõ, ít nhất 30 ký tự' })
  description: string;

  // REQ: BR-TRUST-008 (kết luận phải có căn cứ — nên khiếu nại cũng phải có)
  @ApiProperty({
    type: [String],
    example: ['https://res.cloudinary.com/.../bien-ban-tra-phong.jpg'],
  })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  evidenceUrls: string[];
}

export class ResolveDisputeDto {
  @ApiProperty({ enum: ['RESOLVED', 'DISMISSED'] })
  @IsEnum({ RESOLVED: 'RESOLVED', DISMISSED: 'DISMISSED' })
  outcome: 'RESOLVED' | 'DISMISSED';

  @ApiProperty({
    example:
      'Chủ phòng hoàn trả 5.000.000đ sau khi trừ 2.000.000đ sửa điều hoà có biên bản.',
  })
  @IsString()
  @MinLength(20, { message: 'Kết luận phải ghi rõ, ít nhất 20 ký tự' })
  resolution: string;

  @ApiProperty({
    example: 'Biên bản trả phòng ký hai bên và ảnh điều hoà hỏng ngày 18/11.',
  })
  @IsString()
  @MinLength(20, { message: 'Căn cứ phải ghi rõ, ít nhất 20 ký tự' })
  basis: string;
}

export class AdminDisputeQueryDto {
  @ApiProperty({ required: false, enum: DisputeStatus })
  @IsOptional()
  @IsEnum(DisputeStatus)
  status?: DisputeStatus;

  @ApiProperty({ required: false, description: 'Chỉ lấy việc đã quá hạn' })
  @IsOptional()
  @Type(() => Boolean)
  onlyOverdue?: boolean;

  // Phân trang: bảng khiếu nại chỉ phình theo thời gian, không tự xoá
  // (`BR-TRUST-009`), nên phải có cách giới hạn số dòng trả về.
  @ApiProperty({ required: false, example: 1, description: 'Trang, từ 1' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiProperty({
    required: false,
    example: 20,
    description: 'Số dòng mỗi trang',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
