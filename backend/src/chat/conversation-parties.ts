import { PrismaService } from 'src/prisma/prisma.service';

/** Hai bên của một hội thoại, `ownerId` đã phân giải từ phòng. */
export interface ConversationParties {
  ownerId: string;
  renterId: string;
}

/**
 * Lấy hai bên của hội thoại với **chủ phòng đọc từ `Room.ownerId`**, không đọc
 * cột `Conversation.ownerId` (`API-006`).
 *
 * `Conversation.ownerId` là bản chép lúc tạo hội thoại và không có ràng buộc,
 * nên nếu phòng đổi chủ thì cột đó lệch: chủ mới không thấy hội thoại của
 * phòng mình, còn chủ cũ vẫn đọc được chat của phòng người khác. Đọc qua quan
 * hệ thì luôn đúng, kể cả khi tính năng chuyển chủ phòng ra đời.
 *
 * `renterId` vẫn đọc từ hội thoại vì đó là dữ liệu của chính hội thoại.
 */
export async function resolveConversationParties(
  prisma: PrismaService,
  conversationId: string,
): Promise<ConversationParties | null> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      renterId: true,
      room: { select: { ownerId: true } },
    },
  });

  if (!conversation) return null;

  return {
    ownerId: conversation.room.ownerId,
    renterId: conversation.renterId,
  };
}

/** Người dùng có thuộc hội thoại này không (chủ phòng hoặc người thuê). */
export function isParticipant(
  parties: ConversationParties,
  userId: string,
): boolean {
  return parties.ownerId === userId || parties.renterId === userId;
}

/** Người nhận tin nhắn: bên còn lại của người gửi. */
export function receiverOf(
  parties: ConversationParties,
  senderId: string,
): string {
  return parties.ownerId === senderId ? parties.renterId : parties.ownerId;
}
