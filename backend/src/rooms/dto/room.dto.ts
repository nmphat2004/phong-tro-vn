import { ApiProperty } from '@nestjs/swagger';
import { RoomStatus, RoomType, WaterChargeType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDecimal,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  Max,
} from 'class-validator';

/**
 * Tiền ở biên API là **chuỗi thập phân** (BR-MONEY-002, `LC-006`/`ADR-018`,
 * `ENG-004`). Tối đa 2 phần lẻ vì CSDL đích là `NUMERIC(18,2)`; không đi qua
 * `Number()` nên không có sai số dấu phẩy động.
 */
export const MONEY_DECIMAL_PATTERN = /^\d{1,16}(\.\d{1,2})?$/;

export class CreateRoomDto {
  @ApiProperty({ example: 'Phòng trọ cao cấp quận 1' })
  @IsNotEmpty()
  @IsString()
  title: string;

  // REQ: API-002 (loại phòng là enum `RoomType`, không còn chuỗi tự do)
  @ApiProperty({ enum: RoomType, example: 'room' })
  @IsNotEmpty()
  @IsEnum(RoomType)
  type: RoomType;

  @ApiProperty({ example: 'Phòng rộng rãi, thoáng mát...' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '3500000.00', type: String })
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Giá thuê phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @Matches(/[1-9]/, { message: 'Giá thuê phải lớn hơn 0' })
  price: string;

  @ApiProperty({ required: false, example: '4000.00', type: String })
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền điện phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  electricityCost: string;

  @ApiProperty({ required: false, example: '100000.00', type: String })
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền nước phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  waterCost: string;

  // REQ: BR-MONEY-004 — phải khai đơn vị, không thì không cộng được với tiền thuê
  @ApiProperty({ required: false, enum: WaterChargeType, example: 'PER_M3' })
  @IsOptional()
  @IsEnum(WaterChargeType)
  waterChargeType?: WaterChargeType;

  @ApiProperty({ required: false, example: '3500000.00', type: String })
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền cọc phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  deposit: string;

  @ApiProperty({ example: '3 tháng', required: false })
  @IsOptional()
  @IsString()
  minStay?: string;

  @ApiProperty({ example: 'Không cho nuôi chó mèo' })
  @IsString()
  rule: string;

  @ApiProperty({ example: '123 Nguyễn Huệ, Quận 1, TPHCM' })
  @IsNotEmpty()
  @IsString()
  address: string;

  @ApiProperty({ example: 10.7769 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lat?: number;

  @ApiProperty({ example: 106.7009 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lng?: number;

  @ApiProperty({ example: 25 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  area?: number;

  @ApiProperty({ example: 2 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  floor?: number;

  @ApiProperty({ example: ['uuid-amenity-1', 'uuid-amenity-2'] })
  @IsOptional()
  @IsArray()
  amenityIds: string[];

  @ApiProperty({ example: ['https://cloudinary.com/img1.jpg'] })
  @IsOptional()
  @IsArray()
  imageUrls?: string[];

  @ApiProperty({ example: ['abc123def456'] })
  @IsOptional()
  @IsArray()
  imageHashes?: string[];

  // REQ: BR-FRAUD-011 (băm nội dung gốc để phát hiện ảnh trùng, không dùng ETag)
  @ApiProperty({
    required: false,
    example: ['a3f5…60 ký tự sha256'],
    description: 'Băm sha256 nội dung ảnh gốc, cùng thứ tự với imageUrls',
  })
  @IsOptional()
  @IsArray()
  imageContentHashes?: string[];

  @ApiProperty({ example: 'https://cloudinary.com/img1.jpg' })
  @IsOptional()
  @IsString()
  primaryImageUrl?: string;

  // REQ: FR-UPLOAD-007, BR-FRAUD-010 (ảnh thiếu EXIF là tín hiệu ảnh không thật).
  // Chỉ nhận cờ `true/false`, KHÔNG nhận toạ độ GPS — GPS là vị trí nhà người
  // dùng và không được đi qua API (`BR-UPLOAD-001`).
  @ApiProperty({
    required: false,
    example: [false, true],
    description: 'Ảnh thiếu EXIF hay không, cùng thứ tự với imageUrls',
  })
  @IsOptional()
  @IsArray()
  @IsBoolean({ each: true })
  imageExifMissing?: boolean[];
}

export class UpdateRoomDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ required: false, enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  type?: RoomType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, type: String, example: '4200000.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Giá thuê phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @Matches(/[1-9]/, { message: 'Giá thuê phải lớn hơn 0' })
  price?: string;

  @ApiProperty({ required: false, type: String, example: '4500.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền điện phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  electricityCost?: string;

  @ApiProperty({ required: false, type: String, example: '120000.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền nước phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  waterCost?: string;

  // REQ: BR-MONEY-004 — chủ phòng đổi đơn vị tiền nước được
  @ApiProperty({ required: false, enum: WaterChargeType })
  @IsOptional()
  @IsEnum(WaterChargeType)
  waterChargeType?: WaterChargeType;

  @ApiProperty({ required: false, type: String, example: '4200000.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '1,2', force_decimal: false })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Tiền cọc phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  deposit?: string;

  @ApiProperty({ example: '3 tháng', required: false })
  @IsOptional()
  @IsString()
  minStay?: string;

  @ApiProperty({ example: 'Không cho nuôi chó mèo', required: false })
  @IsOptional()
  @IsString()
  rule?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lat?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  lng?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  area?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  floor?: number;

  @ApiProperty({ enum: RoomStatus, required: false })
  @IsOptional()
  @IsEnum(RoomStatus)
  status?: RoomStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  amenityIds: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  imageUrls?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  imageHashes?: string[];
}

/** DTO cho chủ phòng đổi trạng thái tin của mình (`BR-ROOM-005`, `ENG-010`). */
export class ChangeRoomStatusDto {
  @ApiProperty({ enum: ['AVAILABLE', 'HIDDEN', 'RENTED'] })
  @IsEnum(RoomStatus)
  status: RoomStatus;
}

/**
 * Bộ lọc thời gian đi làm (`FR-SEARCH-001`) — gắn vào `SearchRoomDto` qua kế thừa
 * để giữ file này dưới trần và không phải sửa DTO tìm kiếm hiện có.
 *
 * `BR-SEARCH-002`: toạ độ nơi làm do người dùng cung cấp, hệ thống **không** gọi
 * dịch vụ chỉ đường có phí.
 */
export class CommuteFilterDto {
  @ApiProperty({ required: false, example: '10.7769' })
  @IsOptional()
  @Matches(/^-?\d{1,3}(\.\d{1,8})?$/, { message: 'Vĩ độ không hợp lệ' })
  workplaceLat?: string;

  @ApiProperty({ required: false, example: '106.7009' })
  @IsOptional()
  @Matches(/^-?\d{1,3}(\.\d{1,8})?$/, { message: 'Kinh độ không hợp lệ' })
  workplaceLng?: string;

  @ApiProperty({ required: false, example: 30, description: 'Số phút tối đa' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(240)
  maxCommute?: number;

  // REQ: FR-SEARCH-002 (lọc tin gần một trường đã có trong cache)
  @ApiProperty({
    required: false,
    example: 'node/123456',
    description: 'osmId của trường, lấy từ GET /analytics/schools',
  })
  @IsOptional()
  @IsString()
  nearSchoolId?: string;

  @ApiProperty({
    required: false,
    example: 3,
    description: 'Bán kính quanh trường (km), mặc định 3, tối đa 20',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(20)
  schoolRadiusKm?: number;
}

export class SearchRoomDto extends CommuteFilterDto {
  @ApiProperty({ required: false, example: 'Quận 1' })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({ required: false, type: String, example: '500000.00' })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Giá tối thiểu phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  minPrice?: string;

  @ApiProperty({ required: false, type: String, example: '5000000.00' })
  @Matches(MONEY_DECIMAL_PATTERN, {
    message: 'Giá tối đa phải là chuỗi số, tối đa 2 chữ số thập phân',
  })
  @IsOptional()
  maxPrice?: string;

  @ApiProperty({ required: false, example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  minArea?: number;

  @ApiProperty({ required: false, example: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  maxArea?: number;

  @ApiProperty({ required: false, example: 3 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  @IsOptional()
  minRating?: number;

  @ApiProperty({ required: false, example: 'Quận 1' })
  @IsOptional()
  selectedDistrict?: string;

  @ApiProperty({
    required: false,
    example: ['wifi', 'ac'],
    type: [String],
    description: 'Danh sách mã tiện nghi (vân cách bởi dấu phẩy)',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => {
    if (typeof value === 'string') return value.split(',').filter(Boolean);
    if (Array.isArray(value)) return value;
    return [];
  })
  amenities?: string[];

  // REQ: API-002 (lọc theo loại phòng dùng enum, không nhận chuỗi lạ)
  @ApiProperty({ required: false, enum: RoomType, example: 'room' })
  @IsOptional()
  @IsEnum(RoomType)
  roomType?: RoomType;

  @ApiProperty({ required: false, example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ required: false, example: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 10;

  @ApiProperty({
    required: false,
    enum: ['newest', 'price_asc', 'price_desc', 'rating'],
  })
  @IsOptional()
  @IsIn(['newest', 'price_asc', 'price_desc', 'rating'])
  sortBy?: string = 'newest';
}
