import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  MinLength,
  Max,
  ValidateNested,
} from 'class-validator';

/** Ngày dạng `YYYY-MM-DD`. */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreateLeaseDto {
  @ApiProperty({ example: 'uuid-cua-phong' })
  @IsUUID()
  roomId: string;

  @ApiProperty({ example: 'uuid-nguoi-thue' })
  @IsUUID()
  renterId: string;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Ngày bắt đầu (YYYY-MM-DD)',
  })
  @Matches(DATE_PATTERN, { message: 'Ngày bắt đầu phải dạng YYYY-MM-DD' })
  startDate: string;

  // REQ: BR-LEASE-001 (thuê bao nhiêu tháng thì ghi rõ)
  @ApiProperty({ example: 12, description: 'Kỳ hạn, số tháng nguyên' })
  @Type(() => Number)
  @IsInt({ message: 'Kỳ hạn phải là số tháng nguyên' })
  @Min(1)
  @Max(120)
  months: number;

  @ApiProperty({ required: false, example: 2, description: 'Số người ở' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  occupants?: number;

  // REQ: BR-LEASE-002 (cọc trên 2 tháng phải ghi lý do trong điều khoản)
  @ApiProperty({
    required: false,
    type: [String],
    example: ['Không nuôi thú cưng', 'Cọc 2 tháng vì nhà mới sửa'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  terms?: string[];
}

export class AddAmendmentDto {
  @ApiProperty({ example: 'Hai bên thoả thuận giảm giá thuê từ tháng 7' })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiProperty({
    description: 'Nội dung thay đổi',
    example: { monthlyRent: { from: '3500000.00', to: '3200000.00' } },
  })
  @IsObject()
  changes: Record<string, unknown>;
}

export class GenerateInvoiceDto {
  // REQ: FR-LEASE-003 (hoá đơn theo tháng của hợp đồng)
  @ApiProperty({
    example: '2026-12',
    description: 'Tháng của hoá đơn (YYYY-MM)',
  })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'Tháng phải có dạng YYYY-MM',
  })
  period: string;

  @ApiProperty({ required: false, example: 'Điện tăng vì dùng máy lạnh' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  note?: string;
}

/** Một dòng trong biên bản nhận phòng (`FR-LEASE-002`). */
export class MoveInItemDto {
  @ApiProperty({ example: 'Điều hoà phòng ngủ' })
  @IsString()
  @IsNotEmpty()
  area: string;

  @ApiProperty({ enum: ['GOOD', 'MINOR_WEAR', 'DAMAGED'] })
  @IsEnum({ GOOD: 'GOOD', MINOR_WEAR: 'MINOR_WEAR', DAMAGED: 'DAMAGED' })
  condition: 'GOOD' | 'MINOR_WEAR' | 'DAMAGED';

  // REQ: BR-LEASE-009 (tình trạng hư hỏng/hao mòn phải có ảnh)
  @ApiProperty({
    type: [String],
    example: ['https://res.cloudinary.com/.../dieu-hoa.jpg'],
  })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  imageUrls: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateMoveInReportDto {
  @ApiProperty({ required: false, example: '1250.00' })
  @IsOptional()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  electricityReading?: string;

  @ApiProperty({ required: false, example: '88.00' })
  @IsOptional()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  waterReading?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;

  // Phải có decorator thì `whitelist: true` mới giữ lại trường
  @ApiProperty({ type: [MoveInItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MoveInItemDto)
  items: MoveInItemDto[];
}

/** Một mục hư hỏng trong bản tất toán (`FR-LEASE-005`). */
export class DamageItemDto {
  // REQ: BR-LEASE-005 (mục này PHẢI có trong biên bản nhận phòng)
  @ApiProperty({ example: 'Điều hoà phòng ngủ' })
  @IsString()
  @IsNotEmpty()
  area: string;

  @ApiProperty({ example: '500000.00' })
  @Matches(/^\d{1,16}(\.\d{1,2})?$/, {
    message: 'Số tiền phải là chuỗi thập phân',
  })
  amount: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateSettlementDto {
  @ApiProperty({
    required: false,
    description: 'Cọc đang giữ; bỏ trống thì lấy từ hợp đồng',
  })
  @IsOptional()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  depositHeld?: string;

  @ApiProperty({ required: false, example: '250000.00' })
  @IsOptional()
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  unpaidUtilities?: string;

  @ApiProperty({ required: false, type: [DamageItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamageItemDto)
  damages?: DamageItemDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;
}

/** Phiếu sửa chữa (`FR-LEASE-004`). */
export class CreateTicketDto {
  @ApiProperty({ example: 'Máy lạnh phòng ngủ không lạnh' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Tiêu đề phải ghi rõ, ít nhất 5 ký tự' })
  title: string;

  @ApiProperty({ example: 'Máy chạy nhưng không ra hơi lạnh từ hôm qua.' })
  @IsString()
  @IsNotEmpty()
  @MinLength(10, { message: 'Mô tả phải ghi rõ, ít nhất 10 ký tự' })
  description: string;

  // REQ: BR-LEASE-012 (URGENT mới có hạn 24 giờ)
  @ApiProperty({ enum: ['LOW', 'NORMAL', 'URGENT'], example: 'URGENT' })
  @IsEnum({ LOW: 'LOW', NORMAL: 'NORMAL', URGENT: 'URGENT' })
  severity: 'LOW' | 'NORMAL' | 'URGENT';

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  imageUrls?: string[];
}

export class ChangeTicketStatusDto {
  // REQ: BR-LEASE-011 (mọi đổi trạng thái có nhật ký)
  @ApiProperty({ enum: ['ACKED', 'IN_PROGRESS', 'DONE', 'DISPUTED'] })
  @IsEnum({
    ACKED: 'ACKED',
    IN_PROGRESS: 'IN_PROGRESS',
    DONE: 'DONE',
    DISPUTED: 'DISPUTED',
  })
  status: 'ACKED' | 'IN_PROGRESS' | 'DONE' | 'DISPUTED';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiProperty({ required: false, example: '2026-12-05' })
  @IsOptional()
  @IsString()
  scheduledFor?: string;
}
