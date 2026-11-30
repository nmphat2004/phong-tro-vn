import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { toSuggestion } from './roommate';
import {
  MAX_ROOMMATE_MESSAGE_LENGTH,
  openRoommateConversation,
  pairKeyOf,
  sendRoommateMessage,
} from './roommate-chat';

/**
 * `ENG-036` — trò chuyện giữa hai người đã ghép ở ghép.
 *
 * Lỗi cũ: `expressInterest()` trả `matched: true` và comment ghi "giờ mới được
 * mở chat", nhưng không có gì mở chat — hai người ghép được vẫn không nói chuyện
 * được trong hệ thống, nên bước cuối của tính năng không tồn tại.
 */
describe('roommate-chat (ENG-036)', () => {
  const userA = 'aaaaaaaa-1111-1111-1111-111111111111';
  const userB = 'bbbbbbbb-2222-2222-2222-222222222222';

  function makePrisma(options: {
    forward?: boolean;
    backward?: boolean;
    conversation?: unknown;
  }) {
    return {
      roommateInterest: {
        findUnique: jest
          .fn()
          // Lần gọi thứ nhất: A→B; lần thứ hai: B→A. Dùng mockImplementationOnce
          // để hai lần trả khác nhau, đúng thứ tự `Promise.all` khởi tạo.
          .mockResolvedValueOnce(
            options.forward === false ? null : { id: 'i1' },
          )
          .mockResolvedValueOnce(
            options.backward === false ? null : { id: 'i2' },
          ),
      },
      roommateConversation: {
        upsert: jest.fn().mockResolvedValue({
          id: 'c1',
          pairKey: pairKeyOf(userA, userB),
          userAId: userA,
          userBId: userB,
        }),
        findUnique: jest.fn().mockResolvedValue(options.conversation ?? null),
      },
      roommateMessage: {
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: 'm1', ...data }),
          ),
      },
    } as unknown as PrismaService;
  }

  // REQ: BR-REC-001 (chỉ mở khi cả hai cùng quan tâm)
  it('AC-ROOMMATE-040: hai người cùng quan tâm thì mở được cuộc', async () => {
    const prisma = makePrisma({});
    const result = await openRoommateConversation(prisma, userA, userB);
    expect(result.id).toBe('c1');
  });

  it('AC-ROOMMATE-041: một chiều chưa quan tâm thì KHÔNG mở được', async () => {
    const prisma = makePrisma({ backward: false });
    await expect(
      openRoommateConversation(prisma, userA, userB),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('AC-ROOMMATE-042: chưa ai quan tâm thì không mở được', async () => {
    const prisma = makePrisma({ forward: false, backward: false });
    await expect(
      openRoommateConversation(prisma, userA, userB),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('AC-ROOMMATE-043: không mở cuộc với chính mình', async () => {
    const prisma = makePrisma({});
    await expect(
      openRoommateConversation(prisma, userA, userA),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  /**
   * Cùng `pairKey` dù ai mở trước — nếu không, hai người tạo hai cuộc song song
   * và mỗi người chỉ thấy một nửa câu chuyện.
   */
  it('AC-ROOMMATE-044: pairKey không phụ thuộc thứ tự người mở', () => {
    expect(pairKeyOf(userA, userB)).toBe(pairKeyOf(userB, userA));
    // Hai id sắp xếp tăng dần
    expect(pairKeyOf(userB, userA)).toBe(`${userA}:${userB}`);
  });

  it('AC-ROOMMATE-045: mở hai lần chỉ có MỘT cuộc (upsert theo pairKey)', async () => {
    // `ensure` = mọi lần gọi đều trả "đã quan tâm", vì test này mở cuộc **hai
    // lần** (4 lượt `findUnique`) — `mockResolvedValueOnce` chỉ đủ một lượt.
    const prisma = {
      roommateInterest: {
        findUnique: jest.fn().mockResolvedValue({ id: 'i1' }),
      },
      roommateConversation: {
        upsert: jest.fn().mockResolvedValue({ id: 'c1' }),
      },
    } as unknown as PrismaService;

    await openRoommateConversation(prisma, userA, userB);
    await openRoommateConversation(prisma, userB, userA);

    const upsert = (
      prisma as unknown as { roommateConversation: { upsert: jest.Mock } }
    ).roommateConversation.upsert;
    // Cả hai lần dùng cùng một `pairKey`, nên `upsert` trả cùng cuộc
    expect(upsert.mock.calls[0][0].where.pairKey).toBe(
      upsert.mock.calls[1][0].where.pairKey,
    );
  });

  describe('sendRoommateMessage', () => {
    it('AC-ROOMMATE-046: gửi được khi là thành viên', async () => {
      const prisma = makePrisma({
        conversation: { userAId: userA, userBId: userB },
      });

      const message = await sendRoommateMessage(
        prisma,
        userA,
        'c1',
        '  Chào bạn  ',
      );

      expect(message.content).toBe('Chào bạn'); // đã trim
    });

    it('AC-ROOMMATE-047: người ngoài cuộc không gửi được', async () => {
      const prisma = makePrisma({
        conversation: { userAId: userA, userBId: userB },
      });

      await expect(
        sendRoommateMessage(prisma, 'nguoi-la-9999', 'c1', 'Xin chào'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('AC-ROOMMATE-048: nội dung rỗng bị từ chối', async () => {
      const prisma = makePrisma({
        conversation: { userAId: userA, userBId: userB },
      });

      await expect(
        sendRoommateMessage(prisma, userA, 'c1', '   '),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('AC-ROOMMATE-049: nội dung quá dài bị từ chối', async () => {
      const prisma = makePrisma({
        conversation: { userAId: userA, userBId: userB },
      });

      await expect(
        sendRoommateMessage(
          prisma,
          userA,
          'c1',
          'a'.repeat(MAX_ROOMMATE_MESSAGE_LENGTH + 1),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  /**
   * `ENG-036`: web cần biết **đã ghép chưa** để biết khi nào hiện nút "Nhắn tin".
   * Hiện nút cho người chưa ghép là hứa một việc sẽ bị từ chối (403).
   */
  describe('cờ matched trong gợi ý', () => {
    it('AC-ROOMMATE-050: toSuggestion mặc định matched = false', () => {
      const suggestion = toSuggestion({
        userId: userA,
        fullName: 'Nguyễn A',
        avatarUrl: null,
        score: 80,
        reasons: ['Cùng nhịp sinh hoạt'],
        sharedDistricts: ['quan-1'],
        sharedBudget: null,
      });

      expect(suggestion.matched).toBe(false);
    });

    it('AC-ROOMMATE-051: truyền matched = true thì giữ nguyên', () => {
      const suggestion = toSuggestion({
        userId: userA,
        fullName: 'Nguyễn A',
        avatarUrl: null,
        score: 80,
        reasons: [],
        sharedDistricts: [],
        sharedBudget: null,
        matched: true,
      });

      expect(suggestion.matched).toBe(true);
    });
  });
});
