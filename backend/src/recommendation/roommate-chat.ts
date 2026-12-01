import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';
import type { NotificationsService } from '../notifications/notifications.service';

/**
 * Trò chuyện giữa hai người **đã ghép ở ghép** (`ENG-036`, `FR-REC-007`).
 *
 * **Vì sao cần:** `expressInterest()` trả `matched: true` khi cả hai cùng quan
 * tâm, và comment ghi "giờ mới được xem hồ sơ nhau và **mở chat**" — nhưng không
 * có gì mở chat. Hai người ghép được vẫn không có cách nào nói chuyện trong hệ
 * thống, nên bước cuối của tính năng ghép ở ghép không tồn tại.
 *
 * **Vì sao bảng riêng:** `Conversation` bắt buộc có `roomId` (người thuê hỏi về
 * một tin). Hai người ghép ở ghép không có tin nào làm chủ đề.
 */

/** Độ dài tối đa một tin nhắn — chặn spam và giữ payload nhỏ. */
export const MAX_ROOMMATE_MESSAGE_LENGTH = 2000;

/** Số tin mỗi trang khi tải lịch sử. */
export const ROOMMATE_PAGE_SIZE = 50;

/**
 * Khoá cặp **không phụ thuộc thứ tự**: hai `userId` sắp xếp tăng dần nối `:`.
 *
 * Nhờ vậy `A` mở cuộc với `B` hay `B` mở với `A` đều ra cùng một `pairKey`, và
 * UNIQUE trên cột đó bảo đảm một cặp chỉ có **một** cuộc. Thiếu nó thì hai
 * người tạo hai cuộc song song và mỗi người chỉ thấy một nửa câu chuyện.
 */
const logger = new Logger('RoommateChat');

export function pairKeyOf(userId1: string, userId2: string): string {
  return [userId1, userId2].sort().join(':');
}

/**
 * Kiểm hai người **thật sự đã ghép** (quan tâm hai chiều) mới cho mở chat.
 *
 * `BR-REC-001`: chỉ mở khi cả hai cùng quan tâm — nếu không, đây thành kênh
 * nhắn tin cho người lạ, đúng thứ tính năng ghép ở ghép muốn tránh.
 */
async function assertMatched(
  prisma: PrismaService,
  userId1: string,
  userId2: string,
): Promise<void> {
  if (userId1 === userId2) {
    throw new BadRequestException('Không thể nhắn tin cho chính mình');
  }

  const [forward, backward] = await Promise.all([
    prisma.roommateInterest.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: userId1, toUserId: userId2 },
      },
      select: { id: true },
    }),
    prisma.roommateInterest.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: userId2, toUserId: userId1 },
      },
      select: { id: true },
    }),
  ]);

  if (!forward || !backward) {
    // Cùng thông điệp cho mọi trường hợp: không tiết lộ người kia có hồ sơ hay
    // không (`BR-DATA-010` — không lộ dữ liệu người khác).
    throw new ForbiddenException(
      'Chỉ nhắn tin được khi cả hai đã quan tâm nhau',
    );
  }
}

/**
 * Mở (hoặc lấy lại) cuộc trò chuyện với một người đã ghép.
 *
 * Idempotent: gọi lại trả về cuộc **đã có**, không tạo cuộc thứ hai.
 */
export async function openRoommateConversation(
  prisma: PrismaService,
  actorId: string,
  otherUserId: string,
) {
  await assertMatched(prisma, actorId, otherUserId);

  const pairKey = pairKeyOf(actorId, otherUserId);
  const [userAId, userBId] = pairKey.split(':');

  return prisma.roommateConversation.upsert({
    where: { pairKey },
    update: {},
    create: { pairKey, userAId, userBId },
    select: { id: true, pairKey: true, userAId: true, userBId: true },
  });
}

/**
 * Danh sách cuộc trò chuyện ở ghép của tôi, kèm tin cuối.
 *
 * Sắp theo tin mới nhất để cuộc đang nói dở lên đầu — cùng hành vi với chat
 * theo tin đăng, để người dùng không phải học hai cách sắp xếp.
 */
export async function listRoommateConversations(
  prisma: PrismaService,
  actorId: string,
) {
  const conversations = await prisma.roommateConversation.findMany({
    where: { OR: [{ userAId: actorId }, { userBId: actorId }] },
    select: {
      id: true,
      userAId: true,
      userBId: true,
      createdAt: true,
      // `ENG-036`: mốc đọc của từng bên để tính tin chưa đọc
      lastReadAtA: true,
      lastReadAtB: true,
      messages: {
        orderBy: { sentAt: 'desc' },
        take: 1,
        select: { content: true, sentAt: true, senderId: true },
      },
    },
  });

  /**
   * `ENG-036`: đếm tin **chưa đọc** của người đang xem.
   *
   * Chỉ đếm tin của **bên kia** — tin mình gửi không bao giờ là "chưa đọc" với
   * chính mình. Chưa có mốc đọc thì coi mọi tin của bên kia là chưa đọc.
   */
  const unreadCounts = await Promise.all(
    conversations.map((conversation) => {
      const isUserA = conversation.userAId === actorId;
      const lastReadAt = isUserA
        ? conversation.lastReadAtA
        : conversation.lastReadAtB;
      return prisma.roommateMessage.count({
        where: {
          conversationId: conversation.id,
          senderId: { not: actorId },
          ...(lastReadAt ? { sentAt: { gt: lastReadAt } } : {}),
        },
      });
    }),
  );

  return conversations
    .map((conversation, index) => {
      const otherId =
        conversation.userAId === actorId
          ? conversation.userBId
          : conversation.userAId;
      return {
        id: conversation.id,
        otherUserId: otherId,
        createdAt: conversation.createdAt,
        lastMessage: conversation.messages[0] ?? null,
        unreadCount: unreadCounts[index],
      };
    })
    .sort((a, b) => {
      const left = a.lastMessage?.sentAt ?? a.createdAt;
      const right = b.lastMessage?.sentAt ?? b.createdAt;
      return right.getTime() - left.getTime();
    });
}

/**
 * Đánh dấu **đã đọc** một cuộc ở ghép (`ENG-036`).
 *
 * Ghi mốc thời gian của tin **mới nhất hiện có**, không phải `now()`: nếu ghi
 * `now()` thì một tin đến đúng lúc đang mở cũng bị coi là đã đọc dù người dùng
 * chưa thấy — tin đó biến mất khỏi bộ đếm chưa đọc mà không ai đọc.
 */
export async function markRoommateConversationRead(
  prisma: PrismaService,
  actorId: string,
  conversationId: string,
): Promise<{ readAt: Date }> {
  const conversation = await prisma.roommateConversation.findUnique({
    where: { id: conversationId },
    select: {
      userAId: true,
      userBId: true,
      messages: {
        orderBy: { sentAt: 'desc' },
        take: 1,
        select: { sentAt: true },
      },
    },
  });

  if (!conversation) {
    throw new NotFoundException('Không tìm thấy cuộc trò chuyện');
  }
  if (conversation.userAId !== actorId && conversation.userBId !== actorId) {
    throw new ForbiddenException('Bạn không ở trong cuộc trò chuyện này');
  }

  const readAt = conversation.messages[0]?.sentAt ?? new Date();
  const isUserA = conversation.userAId === actorId;

  await prisma.roommateConversation.update({
    where: { id: conversationId },
    data: isUserA ? { lastReadAtA: readAt } : { lastReadAtB: readAt },
  });

  return { readAt };
}

/**
 * Đọc tin nhắn trong một cuộc ở ghép.
 *
 * `cursor` để tải thêm về phía cũ: trả tin **mới nhất trước**, chỗ gọi đảo lại
 * khi hiển thị. Dùng `cursor` thay `skip` vì tin mới đến liên tục, `skip` sẽ
 * nhảy lặp tin.
 */
export async function listRoommateMessages(
  prisma: PrismaService,
  actorId: string,
  conversationId: string,
  options: { cursor?: string } = {},
) {
  const conversation = await prisma.roommateConversation.findUnique({
    where: { id: conversationId },
    select: { userAId: true, userBId: true },
  });

  if (!conversation)
    throw new NotFoundException('Cuộc trò chuyện không tồn tại');

  // Chỉ hai người trong cuộc mới đọc được. Trả 403 chứ không 404: người dùng
  // biết cuộc này tồn tại (ID đến từ danh sách của chính họ), nên 404 chỉ gây
  // hoang mang.
  if (conversation.userAId !== actorId && conversation.userBId !== actorId) {
    throw new ForbiddenException(
      'Bạn không phải thành viên cuộc trò chuyện này',
    );
  }

  const messages = await prisma.roommateMessage.findMany({
    where: { conversationId },
    orderBy: { sentAt: 'desc' },
    take: ROOMMATE_PAGE_SIZE,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    select: {
      id: true,
      senderId: true,
      content: true,
      sentAt: true,
    },
  });

  return {
    data: messages,
    /** Tin cũ nhất trong trang này — dùng làm `cursor` cho lần tải sau. */
    nextCursor:
      messages.length === ROOMMATE_PAGE_SIZE
        ? messages[messages.length - 1].id
        : null,
  };
}

/** Gửi tin nhắn trong cuộc ở ghép. */
export async function sendRoommateMessage(
  prisma: PrismaService,
  actorId: string,
  conversationId: string,
  content: string,
  /**
   * `ENG-036`: tuỳ chọn — có thì gửi thông báo cho bên kia.
   *
   * Tuỳ chọn để chữ ký cũ (và test hiện có) vẫn chạy; thiếu thì chỉ không thông
   * báo, việc gửi tin vẫn đúng.
   */
  notifications?: NotificationsService | null,
) {
  const trimmed = content.trim();

  if (trimmed.length === 0) {
    throw new BadRequestException('Nội dung tin nhắn không được để trống');
  }
  if (trimmed.length > MAX_ROOMMATE_MESSAGE_LENGTH) {
    throw new BadRequestException(
      `Tin nhắn tối đa ${MAX_ROOMMATE_MESSAGE_LENGTH} ký tự`,
    );
  }

  const conversation = await prisma.roommateConversation.findUnique({
    where: { id: conversationId },
    select: {
      userAId: true,
      userBId: true,
      lastReadAtA: true,
      lastReadAtB: true,
    },
  });

  if (!conversation)
    throw new NotFoundException('Cuộc trò chuyện không tồn tại');

  if (conversation.userAId !== actorId && conversation.userBId !== actorId) {
    throw new ForbiddenException(
      'Bạn không phải thành viên cuộc trò chuyện này',
    );
  }

  const message = await prisma.roommateMessage.create({
    data: { conversationId, senderId: actorId, content: trimmed },
    select: { id: true, senderId: true, content: true, sentAt: true },
  });

  /**
   * `ENG-036`: báo bên kia **nếu họ chưa đọc** cuộc này.
   *
   * Chỉ báo khi bên kia đang thực sự chưa đọc: nếu họ vừa mở (mốc đọc = tin cuối)
   * thì đang ngồi trong cuộc, thông báo chỉ làm phiền. Không chặn việc gửi tin nếu
   * thông báo lỗi — đây là việc phụ.
   */
  if (notifications) {
    try {
      const isSenderA = conversation.userAId === actorId;
      const otherId = isSenderA ? conversation.userBId : conversation.userAId;
      const otherLastRead = isSenderA
        ? conversation.lastReadAtB
        : conversation.lastReadAtA;
      const hasUnreadSince = !otherLastRead || otherLastRead < message.sentAt;

      if (hasUnreadSince) {
        await notifications.create({
          userId: otherId,
          // Dùng `NEW_MESSAGE` (đã có) vì đúng bản chất: có tin nhắn mới chờ đọc
          type: 'NEW_MESSAGE',
          title: 'Tin nhắn mới từ người ghép ở',
          content: 'Bạn có tin nhắn mới trong mục tìm người ở ghép.',
          link: '/roommates',
        });
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      logger.warn(`Không gửi được thông báo tin nhắn ở ghép: ${reason}`);
    }
  }

  return message;
}
