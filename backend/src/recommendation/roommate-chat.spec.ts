import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { toSuggestion } from './roommate';
import {
  MAX_ROOMMATE_MESSAGE_LENGTH,
  markRoommateConversationRead,
  openRoommateConversation,
  pairKeyOf,
  sendRoommateMessage,
} from './roommate-chat';
import type { NotificationsService } from '../notifications/notifications.service';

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

/**
 * `ENG-036` — đánh dấu đã đọc và thông báo tin mới.
 *
 * Vì sao cần: chat chính đã có mốc đọc, chat ở ghép thì chưa, nên hai chỗ cư xử
 * khác nhau dù cùng là "nhắn tin". Người dùng không biết ai đang chờ trả lời.
 */
describe('đọc và thông báo chat ở ghép (ENG-036)', () => {
  const userA = 'aaaaaaaa-1111-1111-1111-111111111111';
  const userB = 'bbbbbbbb-2222-2222-2222-222222222222';
  const conversationId = 'conv-1';

  function makeConversation(overrides: Record<string, unknown> = {}) {
    return {
      userAId: userA,
      userBId: userB,
      lastReadAtA: null,
      lastReadAtB: null,
      messages: [],
      ...overrides,
    };
  }

  function makePrisma(conversation: unknown) {
    return {
      roommateConversation: {
        findUnique: jest.fn().mockResolvedValue(conversation),
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
      roommateMessage: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({
          id: 'm1',
          senderId: userA,
          content: 'xin chào',
          sentAt: new Date('2026-12-01T10:00:00Z'),
        }),
      },
    } as unknown as PrismaService;
  }

  function makeNotifications() {
    return {
      create: jest.fn().mockResolvedValue({}),
    } as unknown as NotificationsService;
  }

  it('AC-REC-060: đánh dấu đã đọc ghi mốc theo tin MỚI NHẤT, không phải now()', async () => {
    const sentAt = new Date('2026-12-01T09:00:00Z');
    const prisma = makePrisma(makeConversation({ messages: [{ sentAt }] }));

    const result = await markRoommateConversationRead(
      prisma,
      userA,
      conversationId,
    );

    // Ghi now() sẽ làm tin đến đúng lúc đang mở bị coi là đã đọc dù chưa thấy
    expect(result.readAt).toEqual(sentAt);
    const update = (
      prisma as unknown as { roommateConversation: { update: jest.Mock } }
    ).roommateConversation.update.mock.calls[0][0] as {
      data: Record<string, unknown>;
    };
    expect(update.data.lastReadAtA).toEqual(sentAt);
    expect(update.data).not.toHaveProperty('lastReadAtB');
  });

  it('AC-REC-061: người ở bên B thì ghi lastReadAtB', async () => {
    const prisma = makePrisma(makeConversation({ messages: [] }));

    await markRoommateConversationRead(prisma, userB, conversationId);

    const update = (
      prisma as unknown as { roommateConversation: { update: jest.Mock } }
    ).roommateConversation.update.mock.calls[0][0] as {
      data: Record<string, unknown>;
    };
    expect(update.data.lastReadAtB).toBeInstanceOf(Date);
    expect(update.data).not.toHaveProperty('lastReadAtA');
  });

  it('AC-REC-062: người ngoài cuộc không đánh dấu đọc được', async () => {
    const prisma = makePrisma(makeConversation());

    await expect(
      markRoommateConversationRead(prisma, 'nguoi-la', conversationId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('AC-REC-063: cuộc không tồn tại thì 404', async () => {
    const prisma = makePrisma(null);

    await expect(
      markRoommateConversationRead(prisma, userA, 'khong-co'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  // Chỉ báo khi bên kia ĐANG chưa đọc; nếu họ vừa mở thì đang ngồi trong cuộc
  it('AC-REC-064: bên kia chưa đọc thì gửi thông báo', async () => {
    const prisma = makePrisma(makeConversation({ lastReadAtB: null }));
    const notifications = makeNotifications();

    await sendRoommateMessage(
      prisma,
      userA,
      conversationId,
      'xin chào',
      notifications,
    );

    expect(
      (notifications as unknown as { create: jest.Mock }).create,
    ).toHaveBeenCalledTimes(1);
    const call = (notifications as unknown as { create: jest.Mock }).create.mock
      .calls[0][0] as { userId: string; type: string };
    expect(call.userId).toBe(userB);
    expect(call.type).toBe('NEW_MESSAGE');
  });

  it('AC-REC-065: bên kia đã đọc hết thì KHÔNG báo', async () => {
    // Đã đọc sau tin cuối cùng hiện có => đang ở trong cuộc
    const prisma = makePrisma(
      makeConversation({ lastReadAtB: new Date('2026-12-02T00:00:00Z') }),
    );
    const notifications = makeNotifications();

    await sendRoommateMessage(
      prisma,
      userA,
      conversationId,
      'xin chào',
      notifications,
    );

    expect(
      (notifications as unknown as { create: jest.Mock }).create,
    ).not.toHaveBeenCalled();
  });

  it('AC-REC-066: không có dịch vụ thông báo thì vẫn gửi được tin', async () => {
    const prisma = makePrisma(makeConversation());

    await expect(
      sendRoommateMessage(prisma, userA, conversationId, 'xin chào'),
    ).resolves.toMatchObject({ id: 'm1' });
  });
});
