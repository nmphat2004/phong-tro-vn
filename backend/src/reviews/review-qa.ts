import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import { scoreQaContent, shouldRejectQa } from '../fraud/qa-fraud';
import type { MeterActor } from '../lease/lease.invoice';

/**
 * Hỏi đáp dưới đánh giá (`FR-REVIEW-011`).
 *
 * **Bài toán:** người đọc đánh giá còn thắc mắc ("cách âm thế nào?") nhưng không
 * có chỗ hỏi; hỏi trong chat thì **chỉ một người biết**, người sau phải hỏi lại.
 *
 * Hai luật:
 * - `BR-REVIEW-012`: câu trả lời **không được chứa số điện thoại hay giá mới** —
 *   việc đó dẫn sang chat, không đưa lên công khai.
 * - `BR-REVIEW-013`: câu hỏi/đáp cũng **qua kiểm duyệt** như đánh giá.
 */

/** Độ dài tối thiểu — câu hỏi một chữ không có giá trị cho người đọc sau. */
export const MIN_QA_LENGTH = 5;

/** Độ dài tối đa — dài hơn thì nên mở chat. */
export const MAX_QA_LENGTH = 500;

/**
 * Số điện thoại Việt Nam và số dạng liên hệ.
 *
 * `BR-REVIEW-012`: để số điện thoại trong câu trả lời công khai là mở đường cho
 * giao dịch ngoài nền tảng — nơi không có khiếu nại, không có đánh giá.
 *
 * Việt Nam: 10 số dạng `0xxxxxxxxx` (đầu 3/5/7/8/9), hoặc `+84` thay cho số 0
 * đầu. Cho phép dấu cách, chấm, gạch giữa các nhóm — người dùng hay viết
 * "090 123 4567", "090.123.4567".
 */
const PHONE_PATTERN = /(?:\+?84|0)(?:[\s.-]?)(?:\d[\s.-]?){8,10}\d/;

/**
 * "4 triệu", "4tr", "4.000.000" — giá mới trong câu trả lời.
 *
 * `BR-REVIEW-012`: giá đàm phán riêng làm người đọc sau hiểu sai giá thật của
 * tin. Giá thuộc về tin đăng, không thuộc về ô trả lời.
 */
const PRICE_PATTERN =
  /(?:\d+\s*(?:triệu|tr\b|nghìn|k\b))|(?:\d{1,3}(?:[.,]\d{3}){2,})/iu;

export interface QaContentCheck {
  ok: boolean;
  reason: string | null;
}

/**
 * Kiểm nội dung câu trả lời (`BR-REVIEW-012`).
 *
 * Tách thành hàm thuần để test được và để thông điệp chỉ nằm một chỗ. Nói rõ
 * **vì sao** bị chặn và **làm gì thay thế** — người dùng không biết thì sẽ thử
 * lại y hệt.
 */
export function containsContactInfo(content: string): QaContentCheck {
  if (PHONE_PATTERN.test(content)) {
    return {
      ok: false,
      reason:
        'Không đưa số điện thoại vào câu trả lời công khai. Hãy dùng chat để trao đổi riêng.',
    };
  }

  if (PRICE_PATTERN.test(content)) {
    return {
      ok: false,
      reason:
        'Không đưa giá vào câu trả lời công khai — giá thuộc về tin đăng. Hãy trao đổi trong chat.',
    };
  }

  return { ok: true, reason: null };
}

/** Kiểm độ dài. */
export function checkLength(content: string): void {
  const trimmed = content.trim();
  if (trimmed.length < MIN_QA_LENGTH) {
    throw new BadRequestException(
      `Nội dung phải có ít nhất ${MIN_QA_LENGTH} ký tự`,
    );
  }
  if (trimmed.length > MAX_QA_LENGTH) {
    throw new BadRequestException(`Nội dung tối đa ${MAX_QA_LENGTH} ký tự`);
  }
}

/**
 * Chặn nội dung Q&A là rác trước khi đưa vào hàng duyệt (`BR-REVIEW-013`).
 *
 * Vì sao chặn hẳn thay vì chỉ gắn cờ: nội dung rác vẫn phải qua admin duyệt, nên
 * đẩy nó vào hàng là bắt admin bấm "từ chối" từng cái. Cùng nguyên tắc
 * `BR-FRAUD-002` — mức `reject` nghĩa là nội dung **không được lưu**.
 *
 * Đếm số nội dung đã gửi trong 24 giờ để bắt dội: một người rải 30 câu hỏi trong
 * một giờ không phải đang quan tâm phòng.
 */
async function assertNotFraud(
  prisma: PrismaService,
  authorId: string,
  content: string,
  isSelfInteraction: boolean,
): Promise<void> {
  const since = new Date(Date.now() - 86400000);

  const [author, questions, answers] = await Promise.all([
    prisma.user.findUnique({
      where: { id: authorId },
      select: { createdAt: true },
    }),
    prisma.reviewQuestion.count({
      where: { authorId, createdAt: { gte: since } },
    }),
    prisma.reviewAnswer.count({
      where: { authorId, createdAt: { gte: since } },
    }),
  ]);

  const accountAgeDays = author
    ? (Date.now() - new Date(author.createdAt).getTime()) / 86400000
    : 0;

  const result = scoreQaContent({
    content,
    accountAgeDays,
    isSelfInteraction,
    sentInLastDay: questions + answers,
  });

  if (shouldRejectQa(result)) {
    throw new BadRequestException(
      `Nội dung bị từ chối tự động: ${result.reasons.join('; ')}. ` +
        'Hãy viết câu hỏi cụ thể về phòng, không kèm thông tin liên hệ.',
    );
  }
}

/**
 * Đặt câu hỏi dưới một đánh giá (`POST /reviews/:id/questions`).
 *
 * `BR-REVIEW-013`: tạo với `status = PENDING`, **không hiện công khai** ngay.
 * Nếu hiện ngay thì người dùng có thể đăng nội dung bất kỳ và nó sống tới khi
 * admin thấy.
 */
export async function askQuestion(
  prisma: PrismaService,
  reviewId: string,
  actor: MeterActor,
  content: string,
) {
  if (!actor.id) throw new ForbiddenException('Phải đăng nhập để đặt câu hỏi');

  checkLength(content);

  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { id: true, isVerified: true },
  });
  if (!review) throw new NotFoundException('Review not found');

  // Câu hỏi công khai nên cũng áp luật liên hệ như câu trả lời — cùng lý do
  const check = containsContactInfo(content);
  if (!check.ok) throw new BadRequestException(check.reason);

  await assertNotFraud(prisma, actor.id, content, false);

  return prisma.reviewQuestion.create({
    data: {
      reviewId,
      authorId: actor.id,
      content: content.trim(),
      // REQ: BR-REVIEW-013 (qua kiểm duyệt, không hiện ngay)
      status: 'PENDING',
    },
  });
}

/**
 * Trả lời một câu hỏi (`POST /questions/:id/answers`).
 *
 * Chỉ **người viết đánh giá** hoặc **chủ phòng** trả lời được — người không liên
 * quan trả lời sẽ thành nơi tán gẫu và có thể nói sai về phòng.
 */
export async function answerQuestion(
  prisma: PrismaService,
  questionId: string,
  actor: MeterActor,
  content: string,
) {
  if (!actor.id) throw new ForbiddenException('Phải đăng nhập để trả lời');

  checkLength(content);

  const question = await prisma.reviewQuestion.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      review: {
        select: {
          reviewerId: true,
          room: { select: { ownerId: true } },
        },
      },
    },
  });
  if (!question) throw new NotFoundException('Question not found');

  const isAuthor = question.review.reviewerId === actor.id;
  const isOwner = question.review.room.ownerId === actor.id;
  if (!isAuthor && !isOwner && !can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException(
      'Chỉ người viết đánh giá hoặc chủ phòng trả lời được',
    );
  }

  // REQ: BR-REVIEW-012 (không số điện thoại, không giá)
  const check = containsContactInfo(content);
  if (!check.ok) throw new BadRequestException(check.reason);

  // `BR-REVIEW-013`: tự trả lời đánh giá của chính mình cũng là tín hiệu gian lận
  await assertNotFraud(prisma, actor.id, content, isAuthor);

  return prisma.reviewAnswer.create({
    data: {
      questionId,
      authorId: actor.id,
      content: content.trim(),
      // REQ: BR-REVIEW-013 (qua kiểm duyệt)
      status: 'PENDING',
    },
  });
}

/**
 * Danh sách câu hỏi đã duyệt dưới một đánh giá (`GET /reviews/:id/questions`).
 *
 * `BR-REVIEW-013`: **chỉ** trả câu hỏi và câu trả lời `APPROVED`. Trả cả
 * `PENDING` là vô hiệu hoá việc kiểm duyệt.
 */
export async function listQuestions(prisma: PrismaService, reviewId: string) {
  const questions = await prisma.reviewQuestion.findMany({
    where: { reviewId, status: 'APPROVED' },
    include: {
      author: { select: { id: true, fullName: true, avatarUrl: true } },
      answers: {
        where: { status: 'APPROVED' },
        include: {
          author: { select: { id: true, fullName: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return questions.map((question) => ({
    id: question.id,
    content: question.content,
    createdAt: question.createdAt,
    author: question.author,
    answers: question.answers.map((answer) => ({
      id: answer.id,
      content: answer.content,
      createdAt: answer.createdAt,
      author: answer.author,
    })),
  }));
}

/**
 * Duyệt hoặc từ chối câu hỏi/đáp (admin — `BR-ADMIN-007`).
 *
 * Dùng chung hàng duyệt với đánh giá: cùng một admin, cùng một tiêu chuẩn.
 *
 * `ENG-037`: báo cho **người đã viết** sau khi duyệt. Không có thông báo thì
 * người hỏi không biết câu mình đã hiện công khai hay bị từ chối — họ tưởng bị
 * bỏ qua, hoặc tưởng đã hiện mà thực ra không. Cùng lỗi đã sửa cho khiếu nại
 * (`DISPUTE_RESOLVED`).
 */
export async function moderateQuestion(
  prisma: PrismaService,
  questionId: string,
  actor: MeterActor,
  status: 'APPROVED' | 'REJECTED',
) {
  if (!can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ admin duyệt được');
  }

  const updated = await prisma.reviewQuestion.update({
    where: { id: questionId },
    data: {
      status,
      moderatedAt: new Date(),
      moderatedById: actor.id ?? null,
    },
    // `ENG-037`: cần `roomId` để thông báo trỏ tới **đúng tin**. Trước đây link
    // là `/rooms?review=<id>` — route `/rooms` không đọc `?review=`, nên người
    // dùng bấm vào chỉ thấy danh sách tin, không thấy câu của mình.
    select: {
      authorId: true,
      reviewId: true,
      content: true,
      review: { select: { roomId: true } },
    },
  });

  await notifyQaAuthor(prisma, {
    userId: updated.authorId,
    kind: 'QUESTION',
    status,
    reviewId: updated.reviewId,
    roomId: updated.review.roomId,
    excerpt: updated.content,
  });

  return updated;
}

/** Duyệt hoặc từ chối câu trả lời (admin — `BR-ADMIN-007`). */
export async function moderateAnswer(
  prisma: PrismaService,
  answerId: string,
  actor: MeterActor,
  status: 'APPROVED' | 'REJECTED',
) {
  if (!can(actor, CAPABILITIES.ROOM_MODERATE)) {
    throw new ForbiddenException('Chỉ admin duyệt được');
  }

  const updated = await prisma.reviewAnswer.update({
    where: { id: answerId },
    data: {
      status,
      moderatedAt: new Date(),
      moderatedById: actor.id ?? null,
    },
    // `ENG-037`: `roomId` để thông báo trỏ tới đúng tin của đánh giá
    select: {
      authorId: true,
      content: true,
      question: {
        select: {
          id: true,
          reviewId: true,
          review: { select: { roomId: true } },
        },
      },
    },
  });

  await notifyQaAuthor(prisma, {
    userId: updated.authorId,
    kind: 'ANSWER',
    status,
    reviewId: updated.question.reviewId,
    roomId: updated.question.review.roomId,
    excerpt: updated.content,
  });

  return updated;
}

/** Độ dài đoạn trích trong thông báo — đủ để nhớ mình đã viết gì. */
const EXCERPT_LENGTH = 60;

/**
 * Báo người viết rằng nội dung của họ đã được duyệt hoặc bị từ chối (`ENG-037`).
 *
 * Nuốt lỗi có chủ đích: đổi trạng thái duyệt là việc chính và đã lưu xong. Nếu
 * chỉ vì gửi thông báo lỗi mà trả `500`, admin tưởng chưa duyệt và bấm lại —
 * tệ hơn nhiều so với một thông báo bị mất.
 */
async function notifyQaAuthor(
  prisma: PrismaService,
  input: {
    userId: string;
    kind: 'QUESTION' | 'ANSWER';
    status: 'APPROVED' | 'REJECTED';
    reviewId: string | null;
    /** Tin của đánh giá — để trỏ tới **đúng** chỗ chứa câu hỏi. */
    roomId: string | null;
    excerpt: string;
  },
) {
  const approved = input.status === 'APPROVED';
  const what = input.kind === 'QUESTION' ? 'Câu hỏi' : 'Câu trả lời';
  const short =
    input.excerpt.length > EXCERPT_LENGTH
      ? `${input.excerpt.slice(0, EXCERPT_LENGTH)}…`
      : input.excerpt;

  /**
   * `ENG-037`: trỏ tới **trang chi tiết tin** kèm `#review-<id>` để nhảy đúng
   * đánh giá. Trước đây link là `/rooms?review=<id>` — `/rooms` **không** đọc
   * `?review=`, nên bấm vào chỉ ra danh sách tin: người dùng không thấy câu của
   * mình đâu, tưởng thông báo sai.
   */
  const link = input.roomId
    ? `/rooms/${input.roomId}${input.reviewId ? `#review-${input.reviewId}` : ''}`
    : '/profile';

  try {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: approved ? 'QA_APPROVED' : 'QA_REJECTED',
        title: approved
          ? `${what} của bạn đã được đăng`
          : `${what} của bạn chưa được đăng`,
        content: approved
          ? `${what} "${short}" đã hiện công khai dưới đánh giá.`
          : `${what} "${short}" không được đăng vì vi phạm quy định nội dung.`,
        link,
      },
    });
  } catch {
    // Xem doc-comment: mất thông báo không được làm hỏng việc duyệt
  }
}
