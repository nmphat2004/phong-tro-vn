import { ApiProperty } from '@nestjs/swagger';
import { MeterKind } from '@prisma/client';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

/** Chuỗi thập phân tối đa 2 phần lẻ (`BR-MONEY-002`). */
const DECIMAL_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

/** Tháng dạng `YYYY-MM`. */
const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export class CreateMeterReadingDto {
  @ApiProperty({ enum: MeterKind, example: 'ELECTRICITY' })
  @IsEnum(MeterKind)
  kind: MeterKind;

  @ApiProperty({
    example: '2026-11',
    description: 'Tháng ghi chỉ số (YYYY-MM)',
  })
  @IsString()
  @Matches(PERIOD_PATTERN, { message: 'Tháng phải có dạng YYYY-MM' })
  period: string;

  @ApiProperty({ example: '1234.00', description: 'Chỉ số đầu kỳ' })
  @IsString()
  @Matches(DECIMAL_PATTERN, {
    message: 'Chỉ số đầu kỳ phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  previous: string;

  @ApiProperty({ example: '1289.00', description: 'Chỉ số cuối kỳ' })
  @IsString()
  @Matches(DECIMAL_PATTERN, {
    message: 'Chỉ số cuối kỳ phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  current: string;

  @ApiProperty({ example: '3500.00', description: 'Đơn giá đ/kWh hoặc đ/m³' })
  @IsString()
  @Matches(DECIMAL_PATTERN, {
    message: 'Đơn giá phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  unitPrice: string;

  @ApiProperty({ required: false, example: 'Đồng hồ thay tháng này' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  note?: string;

  // REQ: FR-LEASE-003 (gắn chỉ số vào hợp đồng để người thuê xem được)
  @ApiProperty({
    required: false,
    description: 'Gắn chỉ số vào một hợp đồng thuê của phòng này',
  })
  @IsOptional()
  @IsUUID()
  leaseId?: string;
}
