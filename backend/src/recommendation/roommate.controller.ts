import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { RoommateGender, RoommateSchedule } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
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
import { NotificationsService } from '../notifications/notifications.service';
import { RoommateChatGateway } from './roommate-chat.gateway';
import {
  listRoommateConversations,
  listRoommateMessages,
  MAX_ROOMMATE_MESSAGE_LENGTH,
  markRoommateConversationRead,
  openRoommateConversation,
  sendRoommateMessage,
} from './roommate-chat';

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

/** Tin nhắn trong cuộc trò chuyện ở ghép (`ENG-036`). */
export class SendRoommateMessageDto {
  @ApiProperty({ example: 'Chào bạn, mình cũng đang tìm phòng Quận 1.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_ROOMMATE_MESSAGE_LENGTH)
  content: string;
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
  constructor(
    private prisma: PrismaService,
    // ENG-036: báo bên kia khi có tin nhắn mới ở ghép
    private notifications: NotificationsService,
    // ENG-036: phát realtime cho người đang mở cuộc
    private readonly chatGateway: RoommateChatGateway,
  ) {}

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

  /**
   * Mở cuộc trò chuyện với người đã ghép (`ENG-036`).
   *
   * Idempotent: gọi lại trả cuộc đã có, không tạo cuộc thứ hai — `pairKey` có
   * UNIQUE lo việc đó ở tầng CSDL.
   */
  @Post('conversations')
  @ApiOperation({ summary: 'Open a chat with a matched roommate' })
  openConversation(@Req() req: any, @Body() dto: InterestDto) {
    return openRoommateConversation(this.prisma, req.user.id, dto.toUserId);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'My roommate conversations' })
  conversations(@Req() req: any) {
    return listRoommateConversations(this.prisma, req.user.id);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Messages in a roommate conversation' })
  @ApiQuery({ name: 'cursor', required: false })
  messages(
    @Req() req: any,
    @Param('id') id: string,
    @Query('cursor') cursor?: string,
  ) {
    return listRoommateMessages(this.prisma, req.user.id, id, { cursor });
  }

  /**
   * Đánh dấu đã đọc (`ENG-036`).
   *
   * Dùng `PATCH` vì chỉ cập nhật một phần trạng thái của cuộc, không thay cả tài
   * nguyên. Ghi mốc là **thời gian tin mới nhất**, không phải `now()` — xem chú
   * thích trong `markRoommateConversationRead`.
   */
  @Patch('conversations/:id/read')
  @ApiOperation({ summary: 'Mark a roommate conversation as read' })
  async markRead(@Req() req: any, @Param('id') id: string) {
    const result = await markRoommateConversationRead(
      this.prisma,
      req.user.id,
      id,
    );
    // `ENG-036`: bên kia thấy "đã đọc" ngay, không phải tải lại
    this.chatGateway.emitRead(id, req.user.id, result.readAt);
    return result;
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message in a roommate conversation' })
  async send(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: SendRoommateMessageDto,
  ) {
    const message = await sendRoommateMessage(
      this.prisma,
      req.user.id,
      id,
      dto.content,
      this.notifications,
    );

    /**
     * `ENG-036`: phát **sau** khi ghi CSDL — phát trước mà ghi lỗi thì người nhận
     * thấy tin không tồn tại khi tải lại. Không chờ kết quả và không để lỗi socket
     * làm hỏng phản hồi HTTP.
     */
    this.chatGateway.emitNewMessage(id, message);

    return message;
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
