import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoommateGender, RoommateSchedule } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { blockedUserIds } from './roommate-block';

/**
 * Ghép người ở ghép (`FR-REC-007`).
 *
 * **Bài toán:** sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là
 * nguồn **gian lận và tranh chấp** lớn.
 *
 * Ba luật chặn, đều vì quyền riêng tư:
 * - `BR-REC-001`: không hiện hồ sơ cho người chưa đăng nhập; **không** hiện hồ
 *   sơ người khác cho tới khi **cả hai** bấm quan tâm. Một chiều thì người được
 *   bày tỏ không biết gì — tránh quấy rối.
 * - `BR-DATA-010`: giới tính, giờ giấc, thú nuôi, hút thuốc là **dữ liệu nhạy
 *   cảm**, chỉ dùng để ghép, **không trả ra ngoài**.
 * - `BR-REC-002`: không gợi ý người đã bị chặn hoặc tài khoản bị khoá.
 */

/** Số gợi ý tối đa một lần trả. */
export const MAX_SUGGESTIONS = 10;

/** Điểm tối thiểu để một người được coi là "tương đồng". */
export const MIN_MATCH_SCORE = 40;

export interface RoommateProfileInput {
  gender: RoommateGender;
  schedule: RoommateSchedule;
  hasPets: boolean;
  smokes: boolean;
  budgetMin: string;
  budgetMax: string;
  districts: string[];
  visible?: boolean;
}

/** Hồ sơ mà người dùng xem của CHÍNH MÌNH — có đủ dữ liệu nhạy cảm. */
export interface MyProfile extends RoommateProfileInput {
  id: string;
  visible: boolean;
}

/**
 * Gợi ý cho người dùng khác — **KHÔNG chứa dữ liệu nhạy cảm** (`BR-DATA-010`).
 *
 * Đây là điểm dễ vi phạm nhất: rất tự nhiên khi viết code là spread cả object hồ
 * sơ ra. Không được — giới tính và giờ giấc của người khác không phải để công
 * khai. Chỉ trả `matchScore` và những nhãn **chung** đủ để hiểu vì sao gợi ý.
 */
export interface RoommateSuggestion {
  userId: string;
  /** Tên hiển thị công khai (không phải email/số điện thoại). */
  displayName: string;
  avatarUrl: string | null;
  /** Điểm tương đồng 0–100, để sắp xếp. */
  matchScore: number;
  /** Lý do chung, KHÔNG nêu giá trị cụ thể của người khác. */
  reasons: string[];
  /** Khoảng ngân sách trùng nhau — thông tin cần để quyết định, không nhạy cảm. */
  sharedBudgetRange: { min: string; max: string } | null;
  /** Quận chung. */
  sharedDistricts: string[];
  /**
   * Đã **ghép** chưa (cả hai cùng quan tâm) — `ENG-036`.
   *
   * Web cần cờ này để biết khi nào hiện nút "Nhắn tin": chỉ người đã ghép mới
   * mở được cuộc trò chuyện (`BR-REC-001`), nên hiện nút cho người chưa ghép là
   * hứa một việc sẽ bị từ chối.
   */
  matched: boolean;
}

/**
 * Cho điểm tương đồng giữa hai hồ sơ.
 *
 * Hàm thuần để test được và để công thức nằm một chỗ. Cố ý **không** cho điểm
 * cho giới tính: gợi ý người khác giới vì "cùng giới" là áp đặt gu ở ghép, trong
 * khi người dùng có nhu cầu khác nhau. Giới tính chỉ dùng để **lọc** khi người
 * dùng chọn (`sameGenderOnly`), không dùng để cho điểm — cùng một lý do khiến ta
 * không cho điểm: đây là lựa chọn an toàn của người dùng, không phải thẩm mỹ của
 * máy.
 */
export function matchScore(
  mine: {
    schedule: RoommateSchedule;
    hasPets: boolean;
    smokes: boolean;
    budgetMin: Prisma.Decimal | string;
    budgetMax: Prisma.Decimal | string;
    districts: string[];
  },
  theirs: {
    schedule: RoommateSchedule;
    hasPets: boolean;
    smokes: boolean;
    budgetMin: Prisma.Decimal | string;
    budgetMax: Prisma.Decimal | string;
    districts: string[];
  },
): number {
  let score = 0;
  let total = 0;

  // Nhịp sinh hoạt: 35 điểm — quan trọng nhất khi ở chung
  total += 35;
  if (mine.schedule === theirs.schedule) {
    score += 35;
  } else if (mine.schedule === 'FLEXIBLE' || theirs.schedule === 'FLEXIBLE') {
    // Người dễ tính thì không xung đột hoàn toàn
    score += 18;
  }

  // Thú nuôi: 20 điểm — dị ứng là chuyện không thể thoả hiệp
  total += 20;
  if (mine.hasPets === theirs.hasPets) score += 20;

  // Hút thuốc: 20 điểm — cũng không thoả hiệp được
  total += 20;
  if (mine.smokes === theirs.smokes) score += 20;

  // Quận chung: 15 điểm
  total += 15;
  const shared = mine.districts.filter((district) =>
    theirs.districts.includes(district),
  );
  if (shared.length > 0) score += 15;

  // Ngân sách chồng nhau: 10 điểm
  total += 10;
  const myMin = new Prisma.Decimal(mine.budgetMin);
  const myMax = new Prisma.Decimal(mine.budgetMax);
  const theirMin = new Prisma.Decimal(theirs.budgetMin);
  const theirMax = new Prisma.Decimal(theirs.budgetMax);
  // Chồng nhau khi khoảng này không nằm hoàn toàn ngoài khoảng kia
  if (myMin.lessThanOrEqualTo(theirMax) && theirMin.lessThanOrEqualTo(myMax)) {
    score += 10;
  }

  return Math.round((score / total) * 100);
}

/** Quận chung giữa hai hồ sơ. */
export function sharedDistrictsOf(mine: string[], theirs: string[]): string[] {
  return mine.filter((district) => theirs.includes(district));
}

/** Lý do chung — cố ý KHÔNG nêu giá trị cụ thể của người khác (`BR-DATA-010`). */
export function matchReasons(
  mine: {
    schedule: RoommateSchedule;
    hasPets: boolean;
    smokes: boolean;
    districts: string[];
  },
  theirs: {
    schedule: RoommateSchedule;
    hasPets: boolean;
    smokes: boolean;
    districts: string[];
  },
): string[] {
  const reasons: string[] = [];

  if (mine.schedule === theirs.schedule) {
    reasons.push('Cùng nhịp sinh hoạt');
  }
  if (mine.hasPets === theirs.hasPets && mine.hasPets) {
    reasons.push('Cùng có thú nuôi');
  }
  if (mine.smokes === theirs.smokes && !mine.smokes) {
    reasons.push('Cùng không hút thuốc');
  }
  if (sharedDistrictsOf(mine.districts, theirs.districts).length > 0) {
    reasons.push('Cùng khu vực mong muốn');
  }

  return reasons;
}

/** Dựng hồ sơ của chính mình (có dữ liệu nhạy cảm — chỉ trả cho chủ hồ sơ). */
export function toMyProfile(profile: {
  id: string;
  gender: RoommateGender;
  schedule: RoommateSchedule;
  hasPets: boolean;
  smokes: boolean;
  budgetMin: Prisma.Decimal;
  budgetMax: Prisma.Decimal;
  districts: string[];
  visible: boolean;
}): MyProfile {
  return {
    id: profile.id,
    gender: profile.gender,
    schedule: profile.schedule,
    hasPets: profile.hasPets,
    smokes: profile.smokes,
    budgetMin: profile.budgetMin.toFixed(2),
    budgetMax: profile.budgetMax.toFixed(2),
    districts: profile.districts,
    visible: profile.visible,
  };
}

/**
 * Dựng gợi ý — **bỏ toàn bộ trường nhạy cảm** của người khác.
 *
 * `BR-DATA-010`: người xem biết "vì sao được gợi ý" nhưng không biết giới tính,
 * giờ giấc, hay có hút thuốc của người kia.
 */
export function toSuggestion(input: {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  score: number;
  reasons: string[];
  sharedDistricts: string[];
  sharedBudget: { min: string; max: string } | null;
  /** `ENG-036`: đã ghép (cả hai cùng quan tâm) chưa. */
  matched?: boolean;
}): RoommateSuggestion {
  return {
    userId: input.userId,
    displayName: input.fullName,
    avatarUrl: input.avatarUrl,
    matchScore: input.score,
    reasons: input.reasons,
    sharedDistricts: input.sharedDistricts,
    sharedBudgetRange: input.sharedBudget,
    matched: input.matched ?? false,
  };
}

/** Lưu hoặc cập nhật hồ sơ của tôi (`PUT /roommates/profile`). */
export async function upsertProfile(
  prisma: PrismaService,
  userId: string,
  input: RoommateProfileInput,
) {
  const min = new Prisma.Decimal(input.budgetMin);
  const max = new Prisma.Decimal(input.budgetMax);

  if (min.isNegative() || max.isNegative()) {
    throw new BadRequestException('Ngân sách không được âm');
  }
  if (max.lessThan(min)) {
    throw new BadRequestException(
      'Ngân sách tối đa phải lớn hơn hoặc bằng ngân sách tối thiểu',
    );
  }

  const data = {
    gender: input.gender,
    schedule: input.schedule,
    hasPets: input.hasPets,
    smokes: input.smokes,
    budgetMin: min,
    budgetMax: max,
    districts: input.districts,
    visible: input.visible ?? true,
  };

  const profile = await prisma.roommateProfile.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });

  return toMyProfile(profile);
}

/** Đọc hồ sơ của tôi; chưa có thì trả `null` (không phải lỗi). */
export async function getMyProfile(prisma: PrismaService, userId: string) {
  const profile = await prisma.roommateProfile.findUnique({
    where: { userId },
  });

  return profile ? toMyProfile(profile) : null;
}

/**
 * Gợi ý người ở ghép tương đồng (`GET /roommates/suggestions`).
 *
 * `BR-REC-002`: loại **ba nhóm** người —
 * 1. tài khoản bị admin khoá (`bannedAt ≠ null`) hoặc đã xoá (`isDeleted`),
 * 2. người **tôi** đã chặn,
 * 3. người **đã chặn tôi**.
 *
 * Nhóm 3 quan trọng ngang nhóm 2: nếu chỉ lọc một chiều thì người đã chặn tôi
 * vẫn thấy tôi trong gợi ý của họ, và tôi vẫn thấy họ — tức là "chặn" không có
 * tác dụng gì trên màn này. Gợi ý là nơi **hai bên nhìn thấy nhau**, nên phải
 * ẩn cả hai chiều.
 *
 * `BR-REC-001`: chỉ xét người có `visible = true`.
 */
export async function listSuggestions(
  prisma: PrismaService,
  userId: string,
  options: { sameGenderOnly?: boolean } = {},
): Promise<RoommateSuggestion[]> {
  const mine = await prisma.roommateProfile.findUnique({ where: { userId } });
  if (!mine) {
    throw new ForbiddenException(
      'Bạn cần tạo hồ sơ ở ghép trước khi xem gợi ý',
    );
  }

  // Người tôi đã bày tỏ — hiện lại cũng được, nhưng đánh dấu
  const sent = await prisma.roommateInterest.findMany({
    where: { fromUserId: userId },
    select: { toUserId: true },
  });
  const sentTo = new Set(sent.map((item) => item.toUserId));

  /**
   * `ENG-036`: người đã quan tâm **lại** tôi — ghép được khi có cả hai chiều.
   *
   * Cần để web biết khi nào hiện nút "Nhắn tin": chỉ người đã ghép mới mở được
   * cuộc trò chuyện (`BR-REC-001`), nên hiện nút cho người chưa ghép là hứa một
   * việc sẽ bị từ chối.
   */
  const receivedRows = await prisma.roommateInterest.findMany({
    where: { toUserId: userId },
    select: { fromUserId: true },
  });
  const receivedFrom = new Set(receivedRows.map((item) => item.fromUserId));

  const blockedIds = await blockedUserIds(prisma, userId);

  /**
   * Lọc theo giới tính (`ENG-036`).
   *
   * **Vì sao `OTHER` không lọc:** người chọn `OTHER` mà bật "chỉ cùng giới" thì chỉ
   * còn những người cũng chọn `OTHER` — nhóm này rất nhỏ, nên bật lên gần như chỉ
   * còn danh sách rỗng. Đó không phải điều họ muốn: họ chọn "chỉ cùng giới" để
   * tránh ghép với giới mình không thoải mái, chứ không phải để lọc đúng nhãn
   * `OTHER`. Với nhãn này, "cùng giới" không có nghĩa xác định nên **bỏ qua bộ
   * lọc** thay vì trả danh sách rỗng — im lặng trả rỗng là lỗi khó hiểu nhất.
   */
  const applyGenderFilter =
    Boolean(options.sameGenderOnly) && mine.gender !== 'OTHER';

  const candidates = await prisma.roommateProfile.findMany({
    where: {
      // REQ: BR-REC-002 — ẩn cả hai chiều chặn, và tài khoản bị khoá/đã xoá.
      // Lọc ở tầng CSDL chứ không lọc sau khi lấy: lọc sau thì người bị chặn vẫn
      // chiếm một suất trong `take: 100` và có thể đẩy người hợp lệ ra ngoài.
      userId: { not: userId, notIn: blockedIds },
      // REQ: BR-REC-001 — chỉ người đang bật hiển thị
      visible: true,
      user: { isDeleted: false, bannedAt: null },
      // Lọc giới tính ở tầng CSDL vì cùng lý do: lọc sau sẽ ăn vào `take`.
      // Chỉ lọc khi người dùng **chủ động** chọn — mặc định vẫn hiện mọi giới,
      // vì áp đặt "phải cùng giới" là quyết định thay người dùng.
      ...(applyGenderFilter ? { gender: mine.gender } : {}),
    },
    include: {
      user: { select: { id: true, fullName: true, avatarUrl: true } },
    },
    take: 100,
  });

  const scored = candidates
    .map((candidate) => {
      const score = matchScore(mine, candidate);
      const shared = sharedDistrictsOf(mine.districts, candidate.districts);

      // Khoảng ngân sách chồng nhau — thông tin cần để quyết định, không nhạy cảm
      const myMin = mine.budgetMin;
      const myMax = mine.budgetMax;
      const sharedBudget =
        myMin.lessThanOrEqualTo(candidate.budgetMax) &&
        candidate.budgetMin.lessThanOrEqualTo(myMax)
          ? {
              min: Prisma.Decimal.max(myMin, candidate.budgetMin).toFixed(2),
              max: Prisma.Decimal.min(myMax, candidate.budgetMax).toFixed(2),
            }
          : null;

      return toSuggestion({
        userId: candidate.user.id,
        fullName: candidate.user.fullName,
        avatarUrl: candidate.user.avatarUrl,
        score,
        reasons: matchReasons(mine, candidate),
        sharedDistricts: shared,
        sharedBudget,
        // Ghép = tôi đã quan tâm VÀ người đó cũng đã quan tâm tôi
        matched:
          sentTo.has(candidate.user.id) && receivedFrom.has(candidate.user.id),
      });
    })
    .filter((suggestion) => suggestion.matchScore >= MIN_MATCH_SCORE)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, MAX_SUGGESTIONS);

  // Đánh dấu người đã bày tỏ để web không hiện nút "quan tâm" lần nữa
  return scored.map((suggestion) => ({
    ...suggestion,
    reasons: sentTo.has(suggestion.userId)
      ? [...suggestion.reasons, 'Bạn đã bày tỏ quan tâm']
      : suggestion.reasons,
  }));
}

/**
 * Bày tỏ quan tâm (`POST /roommates/interest`).
 *
 * `BR-REC-001`: chỉ mở chat khi **cả hai** bấm. Một chiều thì người kia không
 * biết gì — tránh quấy rối và tránh lộ hồ sơ.
 */
export async function expressInterest(
  prisma: PrismaService,
  fromUserId: string,
  toUserId: string,
) {
  if (fromUserId === toUserId) {
    throw new BadRequestException('Không thể bày tỏ quan tâm chính mình');
  }

  const target = await prisma.roommateProfile.findUnique({
    where: { userId: toUserId },
    select: { visible: true },
  });

  // Không tiết lộ người đó có tồn tại hay không — cùng thông điệp cho mọi trường hợp
  if (!target || !target.visible) {
    throw new NotFoundException('Không tìm thấy hồ sơ phù hợp');
  }

  await prisma.roommateInterest.upsert({
    where: {
      fromUserId_toUserId: { fromUserId, toUserId },
    },
    update: {},
    create: { fromUserId, toUserId },
  });

  // Đã quan tâm hai chiều chưa?
  const mutual = await prisma.roommateInterest.findUnique({
    where: {
      fromUserId_toUserId: { fromUserId: toUserId, toUserId: fromUserId },
    },
  });

  return {
    sent: true,
    /** `true` = cả hai đã quan tâm, giờ mới được xem hồ sơ nhau và mở chat. */
    matched: Boolean(mutual),
  };
}

/**
 * Kiểm hai người đã ghép được chưa (`BR-REC-001`).
 *
 * Dùng trước khi cho xem hồ sơ chi tiết hoặc mở chat giữa hai người.
 */
export async function getMatchStatus(
  prisma: PrismaService,
  userId: string,
  otherId: string,
) {
  const [forward, backward] = await Promise.all([
    prisma.roommateInterest.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: userId, toUserId: otherId },
      },
      select: { id: true },
    }),
    prisma.roommateInterest.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: otherId, toUserId: userId },
      },
      select: { id: true },
    }),
  ]);

  return {
    youExpressed: Boolean(forward),
    theyExpressed: Boolean(backward),
    matched: Boolean(forward) && Boolean(backward),
  };
}
