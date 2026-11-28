import { PrismaService } from 'src/prisma/prisma.service';
import {
  isParticipant,
  receiverOf,
  resolveConversationParties,
} from './conversation-parties';

/**
 * API-006: `Conversation.ownerId` là bản chép lúc tạo hội thoại và không có
 * ràng buộc, nên nếu phòng đổi chủ thì cột đó lệch. Đọc chủ phòng qua
 * `Room.ownerId` thì luôn đúng.
 */
describe('conversation-parties (API-006)', () => {
  function makePrisma(conversation: unknown) {
    return {
      conversation: {
        findUnique: jest.fn().mockResolvedValue(conversation),
      },
    } as unknown as PrismaService;
  }

  describe('resolveConversationParties', () => {
    it('AC-CHAT-011: chủ phòng lấy từ Room.ownerId, không từ cột bản chép', async () => {
      // Cột `ownerId` (nếu có đọc) là 'chu-cu', nhưng phòng đã đổi sang 'chu-moi'
      const prisma = makePrisma({
        renterId: 'nguoi-thue',
        ownerId: 'chu-cu',
        room: { ownerId: 'chu-moi' },
      });

      const parties = await resolveConversationParties(prisma, 'conv1');

      expect(parties).toEqual({ ownerId: 'chu-moi', renterId: 'nguoi-thue' });
      // Xác nhận truy vấn không select cột ownerId của hội thoại
      const calls = (prisma.conversation.findUnique as jest.Mock).mock
        .calls as [{ select: Record<string, unknown> }][];
      expect(calls[0][0].select).not.toHaveProperty('ownerId');
    });

    it('hội thoại không tồn tại thì trả null', async () => {
      const prisma = makePrisma(null);

      await expect(
        resolveConversationParties(prisma, 'khong-co'),
      ).resolves.toBeNull();
    });
  });

  describe('isParticipant', () => {
    const parties = { ownerId: 'chu-moi', renterId: 'nguoi-thue' };

    it('chủ mới của phòng là người tham gia', () => {
      expect(isParticipant(parties, 'chu-moi')).toBe(true);
    });

    it('người thuê là người tham gia', () => {
      expect(isParticipant(parties, 'nguoi-thue')).toBe(true);
    });

    it('chủ cũ KHÔNG còn là người tham gia', () => {
      expect(isParticipant(parties, 'chu-cu')).toBe(false);
    });

    it('người lạ không phải người tham gia', () => {
      expect(isParticipant(parties, 'nguoi-la')).toBe(false);
    });
  });

  describe('receiverOf', () => {
    const parties = { ownerId: 'chu-moi', renterId: 'nguoi-thue' };

    it('chủ phòng gửi thì người thuê nhận', () => {
      expect(receiverOf(parties, 'chu-moi')).toBe('nguoi-thue');
    });

    it('người thuê gửi thì chủ phòng nhận (chủ hiện tại của phòng)', () => {
      expect(receiverOf(parties, 'nguoi-thue')).toBe('chu-moi');
    });
  });
});
