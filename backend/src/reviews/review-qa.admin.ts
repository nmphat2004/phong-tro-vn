import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CAPABILITIES, can } from '../auth/capabilities';
import type { MeterActor } from '../lease/lease.invoice';

/**
 * Hàng duyệt câu hỏi/đáp (`BR-ADMIN-007`, `BR-REVIEW-013`).
 *
 * **Vì sao cần:** `askQuestion`/`answerQuestion` lưu `PENDING`; `listQuestions`
 * chỉ trả `APPROVED`. API duyệt (`PUT /questions/:id/moderate`) có nhưng **không
 * có đường nào để admin tìm ra câu đang chờ** — nên mọi câu hỏi nằm `PENDING`
 * vĩnh viễn và người dùng không bao giờ thấy câu trả lời của mình hiện lên.
 * Đây là lỗ hổng chức năng, không phải thiếu tính năng phụ.
 *
 * `BR-ADMIN-007`: duyệt **chung hàng** với đánh giá — cùng admin, cùng tiêu
 * chuẩn. Vì vậy hàng này trả cả câu hỏi và câu trả lời trong một danh sách,
 * không tách hai màn.
 */

/** Số dòng mỗi trang — cùng mức với hàng khiếu nại. */
export const QA_PAGE_SIZE = 20;

export interface QaQueueItem {
  id: string;
  kind: 'QUESTION' | 'ANSWER';
  content: string;
  status: string;
  createdAt: Date;
  author: { id: string; fullName: string; avatarUrl: string | null };
  /** Ngữ cảnh để admin quyết mà không phải mở thêm trang. */
  review: { id: string; comment: string | null; roomTitle: string | null };
  /** Câu trả lời thuộc câu hỏi nào (`null` với câu hỏi). */
  questionContent: string | null;
}

/**
 * Danh sách câu hỏi/đáp đang chờ duyệt, mới nhất trước.
 *
 * `filter` để sau này lọc theo trạng thái; hiện mặc định `PENDING` vì đó là việc
 * cần làm của admin. Trả `{ data, meta }` giống hàng khiếu nại để web dùng cùng
 * một kiểu phân trang.
 */
export async function listQaForAdmin(
  prisma: PrismaService,
  actor: MeterActor,
  filter: {
    status?: 'PENDING' | 'APPROVED' | 'REJECTED';
    page?: number;
    /**
     * Lọc theo **tin** (`ENG-037`).
     *
     * Admin thường xử lý theo một tin cụ thể (đang có nhiều báo cáo về cùng một
     * chủ phòng) chứ không duyệt rải rác toàn hệ thống.
     */
    roomId?: string;
    /** Lọc theo quận, tách từ địa chỉ tin — cùng cách với `utility-benchmark`. */
    district?: string;
    /**
     * Lọc theo khoảng ngày tạo (`ENG-037`).
     *
     * Vì sao cần: khi có nhiều câu hỏi tồn, admin cần xử lý **theo lô** — "xem
     * những câu hỏi của tuần trước". Không lọc được theo ngày thì phải cuộn qua
     * toàn bộ danh sách để tìm mốc, và không kiểm được "hàng chờ có cũ không".
     *
     * Truyền dạng chuỗi ISO (`YYYY-MM-DD`); `from` tính từ 00:00, `to` tính hết
     * ngày đó — admin nhập "đến 30/11" thì mong gồm cả ngày 30/11.
     */
    from?: string;
    to?: string;
  } = {},
) {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin xem được hàng duyệt hỏi đáp');
  }

  const status = filter.status ?? 'PENDING';
  const page = Math.max(1, filter.page ?? 1);

  /**
   * Điều kiện theo ngày (`ENG-037`).
   *
   * `to` cộng thêm một ngày rồi dùng `lt` thay vì `lte` trên mốc 00:00: admin nhập
   * "đến 30/11" phải bao gồm **cả** ngày 30/11, không phải dừng ở 00:00 ngày đó.
   * Đây là lỗi rất dễ mắc và người dùng chỉ phát hiện khi thấy thiếu dữ liệu.
   */
  const createdAt: { gte?: Date; lt?: Date } = {};
  const from = parseDayStart(filter.from);
  if (from) createdAt.gte = from;
  const toExclusive = parseDayStart(filter.to, 1);
  if (toExclusive) createdAt.lt = toExclusive;
  const dateWhere = Object.keys(createdAt).length > 0 ? { createdAt } : {};

  // Điều kiện lọc đặt ở `review.room` để lọc được ở **tầng CSDL**, không lọc sau
  const reviewWhere =
    filter.roomId || filter.district
      ? {
          review: {
            room: {
              ...(filter.roomId ? { id: filter.roomId } : {}),
              ...(filter.district
                ? {
                    address: {
                      contains: filter.district,
                      mode: 'insensitive' as const,
                    },
                  }
                : {}),
            },
          },
        }
      : {};

  const [questions, answers] = await Promise.all([
    prisma.reviewQuestion.findMany({
      where: { status, ...reviewWhere, ...dateWhere },
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true } },
        review: {
          select: {
            id: true,
            comment: true,
            room: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: QA_PAGE_SIZE * page,
    }),
    prisma.reviewAnswer.findMany({
      where: { status, ...reviewWhere, ...dateWhere },
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true } },
        question: {
          select: {
            content: true,
            review: {
              select: {
                id: true,
                comment: true,
                room: { select: { title: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: QA_PAGE_SIZE * page,
    }),
  ]);

  // Gộp hai bảng rồi sắp xếp theo thời gian: admin duyệt theo thứ tự nội dung
  // đến, không theo bảng nào nó nằm trong.
  const merged: QaQueueItem[] = [
    ...questions.map((question) => ({
      id: question.id,
      kind: 'QUESTION' as const,
      content: question.content,
      status: question.status,
      createdAt: question.createdAt,
      author: question.author,
      review: {
        id: question.review.id,
        comment: question.review.comment,
        roomTitle: question.review.room?.title ?? null,
      },
      questionContent: null,
    })),
    ...answers.map((answer) => ({
      id: answer.id,
      kind: 'ANSWER' as const,
      content: answer.content,
      status: answer.status,
      createdAt: answer.createdAt,
      author: answer.author,
      review: {
        id: answer.question.review.id,
        comment: answer.question.review.comment,
        roomTitle: answer.question.review.room?.title ?? null,
      },
      questionContent: answer.question.content,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // Phân trang sau khi gộp: hai bảng không thể `skip` chung một truy vấn.
  // Lấy `page * size` dòng mỗi bảng rồi cắt — với bảng Q&A cỡ nhỏ tới vừa, cách
  // này đúng và đơn giản hơn một câu SQL UNION.
  const start = (page - 1) * QA_PAGE_SIZE;
  const data = merged.slice(start, start + QA_PAGE_SIZE);

  return {
    data,
    meta: {
      total: merged.length,
      page,
      limit: QA_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(merged.length / QA_PAGE_SIZE)),
      status,
    },
  };
}

/**
 * Đổi chuỗi ngày `YYYY-MM-DD` thành mốc 00:00 UTC, cộng thêm `addDays` ngày.
 *
 * Vì sao cần: `new Date('2026-11-30')` cho 00:00 UTC, nhưng admin hiểu "đến
 * 30/11" là **hết** ngày 30/11. Nên dùng `lt` mốc 00:00 của ngày kế tiếp thay vì
 * `lte` mốc 00:00 của ngày đó — nếu không sẽ mất toàn bộ bản ghi trong ngày 30.
 *
 * Trả `null` khi chuỗi rỗng hoặc không phải ngày hợp lệ: lọc theo ngày là tuỳ
 * chọn, nhập sai không được làm hỏng cả trang duyệt.
 */
export function parseDayStart(
  value: string | undefined,
  addDays = 0,
): Date | null {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (addDays === 0) return parsed;
  return new Date(parsed.getTime() + addDays * 86_400_000);
}

/**
 * Duyệt **hàng loạt** các câu hỏi/trả lời đang chờ (`ENG-037`).
 *
 * **Vì sao cần:** khi tồn nhiều (sau đợt spam, hoặc tính năng mới bật), duyệt từng
 * cái là hàng giờ bấm chuột — và trên thực tế admin sẽ bỏ dở, để hàng chờ phình to.
 *
 * **Giới hạn:** chỉ đụng bản ghi đang `PENDING` và **chỉ trong phạm vi đã lọc**
 * (cùng `roomId`/`district`/khoảng ngày với danh sách admin đang xem). Nếu duyệt
 * cả bảng thì một cú bấm sai xoá mất việc cần làm của người khác — không lấy lại
 * được.
 *
 * Trả số bản ghi đã duyệt để web hiện thông báo thật, không đoán.
 */
export async function approveAllPendingQa(
  prisma: PrismaService,
  actor: MeterActor,
  filter: {
    roomId?: string;
    district?: string;
    from?: string;
    to?: string;
  } = {},
): Promise<{ questions: number; answers: number }> {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin duyệt được hỏi đáp');
  }

  const createdAt: { gte?: Date; lt?: Date } = {};
  const from = parseDayStart(filter.from);
  if (from) createdAt.gte = from;
  const toExclusive = parseDayStart(filter.to, 1);
  if (toExclusive) createdAt.lt = toExclusive;
  const dateWhere = Object.keys(createdAt).length > 0 ? { createdAt } : {};

  const roomFilter = {
    room: {
      ...(filter.roomId ? { id: filter.roomId } : {}),
      ...(filter.district
        ? {
            address: {
              contains: filter.district,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    },
  };
  const hasRoomFilter = Boolean(filter.roomId || filter.district);

  const [questions, answers] = await Promise.all([
    prisma.reviewQuestion.updateMany({
      where: {
        status: 'PENDING',
        ...dateWhere,
        ...(hasRoomFilter ? { review: roomFilter } : {}),
      },
      data: { status: 'APPROVED' },
    }),
    prisma.reviewAnswer.updateMany({
      where: {
        status: 'PENDING',
        ...dateWhere,
        ...(hasRoomFilter ? { question: { review: roomFilter } } : {}),
      },
      data: { status: 'APPROVED' },
    }),
  ]);

  return { questions: questions.count, answers: answers.count };
}
