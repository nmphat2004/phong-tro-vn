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
  } = {},
) {
  if (!can(actor, CAPABILITIES.REVIEW_MODERATE)) {
    throw new ForbiddenException('Chỉ admin xem được hàng duyệt hỏi đáp');
  }

  const status = filter.status ?? 'PENDING';
  const page = Math.max(1, filter.page ?? 1);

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
      where: { status, ...reviewWhere },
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
      where: { status, ...reviewWhere },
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
