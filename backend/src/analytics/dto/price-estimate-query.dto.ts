import { ApiProperty } from '@nestjs/swagger';
import { RoomType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

/** Chuỗi thập phân tiền, tối đa 2 phần lẻ (`BR-MONEY-002`). */
const MONEY_DECIMAL_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

/**
 * Tham số cho `GET /analytics/price-estimate` (`ENG-004` phần 2).
 *
 * Trước đây controller gọi `parseFloat`/`parseInt` trần trên 9 query param:
 * `parseInt('abc')` ra `NaN`, `parseFloat('12abc')` ra `12`, và tiền đi qua
 * `parseFloat` mà không ai kiểm. DTO này kiểm ở biên rồi mới chuyển kiểu.
 *
 * Lưu ý: các trường tiền ở đây **vẫn là số** vì chúng đi vào hồi quy OLS
 * (cần số thực để tính trung bình/phương sai). Chúng chỉ để *ước lượng*, không
 * được ghi vào cột `Decimal` nào (`BR-PRICE-007`), nên quy đổi sang `number`
 * ở tầng này là cố ý và có ghi chú.
 */
export class PriceEstimateQueryDto {
  @ApiProperty({ example: 25, description: 'Diện tích (m²)' })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  area: number;

  @ApiProperty({ example: 4, required: false, description: 'Số tiện ích' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  amenityCount?: number;

  @ApiProperty({ example: 1, required: false, description: 'Tầng' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  floor?: number;

  @ApiProperty({ example: 'Quận 1, TP.HCM' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: '4500000.00', required: false, type: String })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Giá hiện tại phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  currentPrice?: string;

  @ApiProperty({ example: 'room', required: false, enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  type?: RoomType;

  @ApiProperty({ example: ['wifi', 'ac'], required: false })
  @IsOptional()
  @IsString()
  amenities?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '4000.00', required: false, type: String })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền điện phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  electricityCost?: string;

  @ApiProperty({ example: '100000.00', required: false, type: String })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền nước phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  waterCost?: string;

  @ApiProperty({ example: '3500000.00', required: false, type: String })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền cọc phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  deposit?: string;
}

/**
 * Đổi chuỗi thập phân sang số **chỉ để ước lượng**. Không dùng hàm này cho
 * tiền sẽ ghi xuống CSDL (`BR-MONEY-001`).
 *
 * REQ: BR-PRICE-007 (ước lượng chỉ để gợi ý, không ghi đè `Room.price`)
 */
export function decimalToEstimateNumber(
  value: string | undefined,
): number | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
