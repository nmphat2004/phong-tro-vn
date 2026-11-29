import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { RoommateGender, RoommateSchedule } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  expressInterest,
  getMatchStatus,
  getMyProfile,
  listSuggestions,
  upsertProfile,
} from './roommate';
import { blockUser, listMyBlocks, unblockUser } from './roommate-block';

export class UpsertRoommateProfileDto {
  @ApiProperty({ enum: ['MALE', 'FEMALE', 'OTHER'] })
  @IsEnum({ MALE: 'MALE', FEMALE: 'FEMALE', OTHER: 'OTHER' })
  gender: RoommateGender;

  @ApiProperty({ enum: ['EARLY_BIRD', 'NIGHT_OWL', 'FLEXIBLE'] })
  @IsEnum({
    EARLY_BIRD: 'EARLY_BIRD',
    NIGHT_OWL: 'NIGHT_OWL',
    FLEXIBLE: 'FLEXIBLE',
  })
  schedule: RoommateSchedule;

  @ApiProperty({ example: false })
  @IsBoolean()
  hasPets: boolean;

  @ApiProperty({ example: false })
  @IsBoolean()
  smokes: boolean;

  @ApiProperty({ example: '2000000.00' })
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  budgetMin: string;

  @ApiProperty({ example: '4000000.00' })
  @Matches(/^\d{1,16}(\.\d{1,2})?$/)
  budgetMax: string;

  @ApiProperty({ type: [String], example: ['quan-1', 'quan-3'] })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  districts: string[];

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  visible?: boolean;
}

export class InterestDto {
  @ApiProperty()
  @IsString()
  toUserId: string;
}

export class BlockUserDto {
  @ApiProperty()
  @IsString()
  blockedId: string;

  @ApiProperty({ required: false, description: 'Lý do (chỉ mình bạn thấy)' })
  @IsOptional()
  @IsString()
  reason?: string;
}

/**
 * Bộ lọc gợi ý (`FR-REC-007`).
 *
 * `sameGenderOnly` là **lựa chọn an toàn của người dùng**, không phải mặc định:
 * nhiều bạn nữ không muốn ở ghép với nam, và bắt họ tự dò từng hồ sơ là bỏ mặc
 * họ. Nhưng mặc định vẫn hiện mọi giới — áp đặt "phải cùng giới" là quyết định
 * thay người dùng.
 */
export class SuggestQueryDto {
  @ApiProperty({
    required: false,
    example: true,
    description: 'Chỉ gợi ý người cùng giới với tôi',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  sameGenderOnly?: boolean;
}

/**
 * Ghép người ở ghép (`FR-REC-007`).
 *
 * `BR-REC-001`: **toàn bộ** sau `JwtGuard` — không hiện hồ sơ cho người chưa
 * đăng nhập, và chỉ lộ hồ sơ khi cả hai cùng bày tỏ quan tâm.
 * `BR-DATA-010`: gợi ý **không** chứa giới tính/giờ giấc/thú nuôi/hút thuốc
 * của người khác.
 */
@ApiTags('Roommates')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('roommates')
export class RoommateController {
  constructor(private prisma: PrismaService) {}

  @Get('profile')
  @ApiOperation({ summary: 'My roommate profile' })
  getMyProfile(@Req() req: any) {
    return getMyProfile(this.prisma, req.user.id);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Create or update my roommate profile' })
  upsertProfile(@Req() req: any, @Body() dto: UpsertRoommateProfileDto) {
    return upsertProfile(this.prisma, req.user.id, dto);
  }

  // REQ: BR-DATA-010 (gợi ý không lộ dữ liệu nhạy cảm của người khác)
  @Get('suggestions')
  @ApiOperation({ summary: 'Suggest similar roommates (no sensitive fields)' })
  suggestions(@Req() req: any, @Query() query: SuggestQueryDto) {
    return listSuggestions(this.prisma, req.user.id, {
      sameGenderOnly: query.sameGenderOnly,
    });
  }

  // REQ: BR-REC-001 (chỉ mở khi cả hai bày tỏ)
  @Post('interest')
  @ApiOperation({ summary: 'Express interest in a roommate' })
  interest(@Req() req: any, @Body() dto: InterestDto) {
    return expressInterest(this.prisma, req.user.id, dto.toUserId);
  }

  @Get('interest/:otherId')
  @ApiOperation({ summary: 'Match status with another user' })
  matchStatus(@Param('otherId') otherId: string, @Req() req: any) {
    return getMatchStatus(this.prisma, req.user.id, otherId);
  }

  // REQ: BR-REC-002 (chặn người dùng — gợi ý ẩn cả hai chiều chặn)
  @Get('blocks')
  @ApiOperation({ summary: 'Users I have blocked' })
  myBlocks(@Req() req: any) {
    return listMyBlocks(this.prisma, req.user.id);
  }

  @Post('blocks')
  @ApiOperation({ summary: 'Block a user (hides suggestions both ways)' })
  block(@Req() req: any, @Body() dto: BlockUserDto) {
    return blockUser(this.prisma, req.user.id, dto.blockedId, dto.reason);
  }

  @Delete('blocks/:blockedId')
  @ApiOperation({ summary: 'Unblock a user' })
  unblock(@Param('blockedId') blockedId: string, @Req() req: any) {
    return unblockUser(this.prisma, req.user.id, blockedId);
  }
}
