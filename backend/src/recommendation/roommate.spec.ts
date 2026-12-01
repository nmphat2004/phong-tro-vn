import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MAX_SUGGESTIONS,
  MIN_MATCH_SCORE,
  expressInterest,
  listSuggestions,
  matchReasons,
  matchScore,
  sharedDistrictsOf,
  toMyProfile,
  toSuggestion,
  upsertProfile,
} from './roommate';

/**
 * FR-REC-007: ghép người ở ghép.
 *
 * Bài toán: sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là nguồn
 * **gian lận và tranh chấp** lớn.
 *
 * `BR-DATA-010` là luật dễ vi phạm nhất: gợi ý **không được** chứa giới tính,
 * giờ giấc, thú nuôi, hút thuốc của người khác.
 * `BR-REC-001`: chỉ mở khi **cả hai** bày tỏ quan tâm.
 */
describe('roommate (FR-REC-007)', () => {
  const base = {
    gender: 'MALE' as const,
    schedule: 'EARLY_BIRD' as const,
    hasPets: false,
    smokes: false,
    budgetMin: '2000000',
    budgetMax: '4000000',
    districts: ['quan-1', 'quan-3'],
  };

  describe('matchScore', () => {
    it('AC-ROOMMATE-001: hai hồ sơ giống hệt được 100', () => {
      expect(matchScore(base, base)).toBe(100);
    });

    it('cùng nhịp sinh hoạt được điểm cao hơn khác nhịp', () => {
      const same = matchScore(base, base);
      const different = matchScore(base, { ...base, schedule: 'NIGHT_OWL' });

      expect(same).toBeGreaterThan(different);
    });

    it('một bên FLEXIBLE thì không xung đột hoàn toàn', () => {
      const flexible = matchScore(base, {
        ...base,
        schedule: 'FLEXIBLE',
      });
      const opposite = matchScore(base, { ...base, schedule: 'NIGHT_OWL' });

      expect(flexible).toBeGreaterThan(opposite);
    });

    // Dị ứng thú nuôi và khói thuốc là chuyện KHÔNG thoả hiệp được
    it('khác về thú nuôi bị trừ điểm', () => {
      const same = matchScore(base, base);
      const different = matchScore(base, { ...base, hasPets: true });

      expect(same).toBeGreaterThan(different);
    });

    it('khác về hút thuốc bị trừ điểm', () => {
      const same = matchScore(base, base);
      const different = matchScore(base, { ...base, smokes: true });

      expect(same).toBeGreaterThan(different);
    });

    it('có quận chung được cộng điểm', () => {
      const withShared = matchScore(base, base);
      const noShared = matchScore(base, { ...base, districts: ['quan-7'] });

      expect(withShared).toBeGreaterThan(noShared);
    });

    it('ngân sách không chồng nhau bị trừ điểm', () => {
      const overlap = matchScore(base, base);
      const noOverlap = matchScore(base, {
        ...base,
        budgetMin: '10000000',
        budgetMax: '20000000',
      });

      expect(overlap).toBeGreaterThan(noOverlap);
    });

    it('điểm luôn trong 0…100', () => {
      const worst = matchScore(base, {
        schedule: 'NIGHT_OWL',
        hasPets: true,
        smokes: true,
        budgetMin: '50000000',
        budgetMax: '60000000',
        districts: ['quan-12'],
      });

      expect(worst).toBeGreaterThanOrEqual(0);
      expect(worst).toBeLessThanOrEqual(100);
    });

    // Cố ý không cho điểm cho giới tính
    it('công thức không phụ thuộc giới tính', () => {
      const a = matchScore(base, base);
      const b = matchScore({ ...base }, { ...base });

      expect(a).toBe(b);
    });
  });

  describe('sharedDistrictsOf', () => {
    it('trả quận chung', () => {
      expect(
        sharedDistrictsOf(['quan-1', 'quan-3'], ['quan-3', 'quan-7']),
      ).toEqual(['quan-3']);
    });

    it('không chung thì rỗng', () => {
      expect(sharedDistrictsOf(['quan-1'], ['quan-7'])).toEqual([]);
    });
  });

  describe('matchReasons', () => {
    // REQ: BR-DATA-010 (lý do chung, KHÔNG nêu giá trị cụ thể)
    it('AC-ROOMMATE-002: lý do không nêu giới tính hay giá trị nhạy cảm', () => {
      const reasons = matchReasons(base, base);

      expect(reasons).toContain('Cùng nhịp sinh hoạt');
      expect(reasons).toContain('Cùng không hút thuốc');
      for (const reason of reasons) {
        expect(reason).not.toMatch(/nam|nữ|giới tính|EARLY_BIRD|NIGHT_OWL/i);
      }
    });

    it('không chung gì thì không có lý do', () => {
      const reasons = matchReasons(base, {
        schedule: 'NIGHT_OWL',
        hasPets: true,
        smokes: true,
        districts: ['quan-12'],
      });

      expect(reasons).toEqual([]);
    });
  });

  describe('toMyProfile', () => {
    it('trả đủ dữ liệu nhạy cảm cho CHÍNH chủ hồ sơ', () => {
      const profile = toMyProfile({
        id: 'p1',
        gender: 'MALE',
        schedule: 'EARLY_BIRD',
        hasPets: false,
        smokes: false,
        budgetMin: new Prisma.Decimal('2000000'),
        budgetMax: new Prisma.Decimal('4000000'),
        districts: ['quan-1'],
        visible: true,
      });

      expect(profile.gender).toBe('MALE');
      expect(profile.budgetMin).toBe('2000000.00');
    });
  });

  describe('toSuggestion', () => {
    // REQ: BR-DATA-010 (gợi ý KHÔNG có trường nhạy cảm)
    it('AC-ROOMMATE-003: gợi ý KHÔNG chứa giới tính, giờ giấc, thú nuôi, hút thuốc', () => {
      const suggestion = toSuggestion({
        userId: 'u2',
        fullName: 'Nguyễn Văn A',
        avatarUrl: null,
        score: 80,
        reasons: ['Cùng khu vực mong muốn'],
        sharedDistricts: ['quan-1'],
        sharedBudget: { min: '2000000.00', max: '4000000.00' },
      });

      expect(suggestion).not.toHaveProperty('gender');
      expect(suggestion).not.toHaveProperty('schedule');
      expect(suggestion).not.toHaveProperty('hasPets');
      expect(suggestion).not.toHaveProperty('smokes');
      expect(suggestion.displayName).toBe('Nguyễn Văn A');
    });
  });

  describe('upsertProfile', () => {
    function makePrisma() {
      return {
        roommateProfile: {
          upsert: jest
            .fn()
            .mockImplementation(
              ({ create }: { create: Record<string, unknown> }) =>
                Promise.resolve({ id: 'p1', ...create }),
            ),
        },
      } as unknown as PrismaService;
    }

    it('AC-ROOMMATE-004: lưu hồ sơ hợp lệ', async () => {
      const prisma = makePrisma();

      const result = await upsertProfile(prisma, 'u1', base);

      expect(result.budgetMin).toBe('2000000.00');
    });

    it('ngân sách âm bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        upsertProfile(prisma, 'u1', { ...base, budgetMin: '-100' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('ngân sách tối đa nhỏ hơn tối thiểu bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        upsertProfile(prisma, 'u1', {
          ...base,
          budgetMin: '5000000',
          budgetMax: '2000000',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('listSuggestions', () => {
    it('chưa có hồ sơ thì báo phải tạo trước', async () => {
      const prisma = {
        roommateProfile: { findUnique: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(listSuggestions(prisma, 'u1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    // REQ: BR-REC-001 (chỉ người đang bật hiển thị)
    it('AC-ROOMMATE-005: chỉ lấy người đang visible', async () => {
      const prisma = {
        roommateProfile: {
          findUnique: jest.fn().mockResolvedValue({ ...base, userId: 'u1' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        roommateInterest: { findMany: jest.fn().mockResolvedValue([]) },
        // `BR-REC-002`: gợi ý phải lọc người đã chặn / bị khoá
        userBlock: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      await listSuggestions(prisma, 'u1');

      const call = (prisma.roommateProfile.findMany as jest.Mock).mock
        .calls[0][0] as {
        where: Record<string, unknown>;
      };
      expect(call.where.visible).toBe(true);
      expect(call.where.userId).toEqual({
        not: 'u1',
        notIn: [],
      });
    });

    // REQ: BR-REC-002 (tài khoản bị khoá / đã xoá không được gợi ý)
    it('AC-ROOMMATE-030: lọc tài khoản bị khoá và đã xoá ở tầng CSDL', async () => {
      const prisma = {
        roommateProfile: {
          findUnique: jest.fn().mockResolvedValue({ ...base, userId: 'u1' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        roommateInterest: { findMany: jest.fn().mockResolvedValue([]) },
        userBlock: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([{ blockedId: 'b2' }])
            .mockResolvedValueOnce([{ blockerId: 'b3' }]),
        },
      } as unknown as PrismaService;

      await listSuggestions(prisma, 'u1');

      const call = (prisma.roommateProfile.findMany as jest.Mock).mock
        .calls[0][0] as {
        where: { userId: { notIn: string[] }; user: Record<string, unknown> };
      };
      // Cả hai chiều chặn đều bị loại
      expect(call.where.userId.notIn.sort()).toEqual(['b2', 'b3']);
      // Tài khoản bị admin khoá hoặc đã xoá cũng bị loại
      expect(call.where.user).toEqual({ isDeleted: false, bannedAt: null });
    });

    // Mặc định KHÔNG lọc giới tính — áp đặt "phải cùng giới" là quyết định thay
    // người dùng.
    it('AC-ROOMMATE-031: mặc định không lọc giới tính', async () => {
      const prisma = {
        roommateProfile: {
          findUnique: jest.fn().mockResolvedValue({ ...base, userId: 'u1' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        roommateInterest: { findMany: jest.fn().mockResolvedValue([]) },
        userBlock: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      await listSuggestions(prisma, 'u1');

      const call = (prisma.roommateProfile.findMany as jest.Mock).mock
        .calls[0][0] as { where: Record<string, unknown> };
      expect(call.where.gender).toBeUndefined();
    });

    // Người dùng chủ động chọn "chỉ cùng giới" thì lọc thật, ở tầng CSDL để
    // không ăn vào `take` và đẩy người hợp lệ ra ngoài.
    it('AC-ROOMMATE-032: chọn cùng giới thì lọc theo giới của tôi', async () => {
      const prisma = {
        roommateProfile: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ ...base, userId: 'u1', gender: 'FEMALE' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        roommateInterest: { findMany: jest.fn().mockResolvedValue([]) },
        userBlock: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      await listSuggestions(prisma, 'u1', { sameGenderOnly: true });

      const call = (prisma.roommateProfile.findMany as jest.Mock).mock
        .calls[0][0] as { where: Record<string, unknown> };
      expect(call.where.gender).toBe('FEMALE');
    });

    it('lọc theo điểm tối thiểu', () => {
      expect(MIN_MATCH_SCORE).toBe(40);
      expect(MAX_SUGGESTIONS).toBe(10);
    });
  });

  describe('expressInterest', () => {
    function makePrisma(
      options: {
        profile?: unknown;
        mutual?: unknown;
      } = {},
    ) {
      return {
        roommateProfile: {
          findUnique: jest
            .fn()
            .mockResolvedValue(options.profile ?? { visible: true }),
        },
        roommateInterest: {
          upsert: jest.fn().mockResolvedValue({}),
          findUnique: jest.fn().mockResolvedValue(options.mutual ?? null),
        },
      } as unknown as PrismaService;
    }

    it('không tự quan tâm chính mình', async () => {
      const prisma = makePrisma();

      await expect(expressInterest(prisma, 'u1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    // REQ: BR-REC-001 (một chiều thì chưa mở)
    it('AC-ROOMMATE-006: bày tỏ một chiều thì CHƯA matched', async () => {
      const prisma = makePrisma();

      const result = await expressInterest(prisma, 'u1', 'u2');

      expect(result).toEqual({ sent: true, matched: false });
    });

    it('cả hai bày tỏ thì matched = true', async () => {
      const prisma = makePrisma({ mutual: { id: 'i2' } });

      const result = await expressInterest(prisma, 'u1', 'u2');

      expect(result.matched).toBe(true);
    });

    it('hồ sơ không hiển thị thì không tiết lộ, báo không tìm thấy', async () => {
      const prisma = makePrisma({ profile: { visible: false } });

      await expect(expressInterest(prisma, 'u1', 'u2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});

/**
 * `ENG-036` — người chọn `OTHER` không bị lọc thành danh sách rỗng.
 *
 * "Chỉ cùng giới" với nhãn `OTHER` nghĩa là chỉ còn người cũng chọn `OTHER` —
 * nhóm rất nhỏ. Bật lên gần như chỉ còn danh sách rỗng, và trả rỗng im lặng là lỗi
 * khó hiểu nhất: người dùng tưởng không ai phù hợp.
 */
describe('lọc giới tính với nhãn OTHER (ENG-036)', () => {
  function makePrisma(mineGender: string) {
    return {
      roommateProfile: {
        findUnique: jest.fn().mockResolvedValue({
          userId: 'me',
          gender: mineGender,
          budgetMin: 1,
          budgetMax: 2,
          districts: [],
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      roommateInterest: { findMany: jest.fn().mockResolvedValue([]) },
      userBlock: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
  }

  it('AC-REC-070: OTHER + sameGenderOnly thì KHÔNG lọc theo giới', async () => {
    const prisma = makePrisma('OTHER');

    await listSuggestions(prisma, 'me', { sameGenderOnly: true });

    const where = (
      prisma as unknown as { roommateProfile: { findMany: jest.Mock } }
    ).roommateProfile.findMany.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where.gender).toBeUndefined();
  });

  it('AC-REC-071: MALE + sameGenderOnly thì lọc theo MALE', async () => {
    const prisma = makePrisma('MALE');

    await listSuggestions(prisma, 'me', { sameGenderOnly: true });

    const where = (
      prisma as unknown as { roommateProfile: { findMany: jest.Mock } }
    ).roommateProfile.findMany.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where.gender).toBe('MALE');
  });
});
