import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { QA_PAGE_SIZE, listQaForAdmin } from './review-qa.admin';

/**
 * `BR-ADMIN-007` / `BR-REVIEW-013` — hàng duyệt câu hỏi/đáp.
 *
 * Lỗ hổng đã sửa: câu hỏi/đáp lưu `PENDING`, `listQuestions` chỉ trả `APPROVED`,
 * API duyệt có — nhưng **không có đường nào để admin tìm ra câu đang chờ**. Nên
 * mọi câu nằm `PENDING` vĩnh viễn và người dùng không bao giờ thấy câu trả lời
 * của mình hiện lên.
 */
describe('listQaForAdmin (BR-ADMIN-007)', () => {
  const admin = { id: 'admin1', role: 'ADMIN' };
  const renter = { id: 'u1', role: 'RENTER' };

  function makeQuestion(overrides: Record<string, unknown> = {}) {
    return {
      id: 'q1',
      content: 'Phòng này cách âm thế nào ạ?',
      status: 'PENDING',
      createdAt: new Date('2026-11-29T10:00:00Z'),
      author: { id: 'u1', fullName: 'Nguyễn A', avatarUrl: null },
      review: { id: 'r1', comment: 'Phòng tốt', room: { title: 'Phòng Q1' } },
      ...overrides,
    };
  }

  function makeAnswer(overrides: Record<string, unknown> = {}) {
    return {
      id: 'a1',
      content: 'Cách âm khá tốt, mình ở tầng 3 không nghe gì.',
      status: 'PENDING',
      createdAt: new Date('2026-11-29T11:00:00Z'),
      author: { id: 'owner1', fullName: 'Chủ B', avatarUrl: null },
      question: {
        content: 'Cách âm thế nào ạ?',
        review: { id: 'r1', comment: 'Phòng tốt', room: { title: 'Phòng Q1' } },
      },
      ...overrides,
    };
  }

  function makePrisma(questions: unknown[], answers: unknown[]) {
    return {
      reviewQuestion: { findMany: jest.fn().mockResolvedValue(questions) },
      reviewAnswer: { findMany: jest.fn().mockResolvedValue(answers) },
    } as unknown as PrismaService;
  }

  it('AC-QA-020: trả cả câu hỏi và câu trả lời đang chờ duyệt', async () => {
    const prisma = makePrisma([makeQuestion()], [makeAnswer()]);

    const result = await listQaForAdmin(prisma, admin);

    expect(result.data).toHaveLength(2);
    expect(result.data.map((row) => row.kind).sort()).toEqual([
      'ANSWER',
      'QUESTION',
    ]);
  });

  // Admin duyệt theo thứ tự nội dung đến, không theo bảng nào nó nằm trong
  it('AC-QA-021: gộp hai bảng rồi sắp xếp mới nhất trước', async () => {
    const prisma = makePrisma([makeQuestion()], [makeAnswer()]);

    const result = await listQaForAdmin(prisma, admin);

    // a1 (11:00) mới hơn q1 (10:00)
    expect(result.data[0].id).toBe('a1');
    expect(result.data[1].id).toBe('q1');
  });

  it('AC-QA-022: mặc định chỉ lấy PENDING', async () => {
    const prisma = makePrisma([], []);

    await listQaForAdmin(prisma, admin);

    const questionFindMany = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany;
    const call = questionFindMany.mock.calls[0][0] as {
      where: { status: string };
    };
    expect(call.where.status).toBe('PENDING');
  });

  // Ngữ cảnh để admin quyết mà không phải mở thêm trang
  it('AC-QA-023: mỗi dòng kèm ngữ cảnh đánh giá và tin', async () => {
    const prisma = makePrisma([makeQuestion()], [makeAnswer()]);

    const result = await listQaForAdmin(prisma, admin);

    const question = result.data.find((row) => row.kind === 'QUESTION');
    expect(question?.review.roomTitle).toBe('Phòng Q1');
    expect(question?.review.comment).toBe('Phòng tốt');

    const answer = result.data.find((row) => row.kind === 'ANSWER');
    // Câu trả lời kèm câu hỏi mà nó trả lời
    expect(answer?.questionContent).toBe('Cách âm thế nào ạ?');
  });

  // REQ: BR-ADMIN-007 (duyệt là việc của admin)
  it('AC-QA-024: người dùng thường không vào được hàng duyệt', async () => {
    const prisma = makePrisma([], []);

    await expect(listQaForAdmin(prisma, renter)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('AC-QA-025: phân trang cắt đúng số dòng', async () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      makeQuestion({
        id: `q${index}`,
        createdAt: new Date(2026, 10, 29, 10, index),
      }),
    );
    const prisma = makePrisma(many, []);

    const page1 = await listQaForAdmin(prisma, admin, { page: 1 });
    const page2 = await listQaForAdmin(prisma, admin, { page: 2 });

    expect(page1.data).toHaveLength(QA_PAGE_SIZE);
    expect(page2.data).toHaveLength(30 - QA_PAGE_SIZE);
    // Không trùng dòng giữa hai trang
    expect(page1.data[0].id).not.toBe(page2.data[0].id);
  });

  /**
   * `ENG-037`: admin thường xử lý theo **một tin cụ thể** (nhiều báo cáo về
   * cùng chủ phòng), chứ không duyệt rải rác toàn hệ thống.
   */
  it('AC-QA-026: lọc theo tin đặt điều kiện ở tầng CSDL', async () => {
    const prisma = makePrisma([], []);

    await listQaForAdmin(prisma, admin, { roomId: 'room-9' });

    const findMany = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany;
    const where = findMany.mock.calls[0][0].where as {
      review: { room: { id?: string } };
    };
    // Điều kiện nằm trong `where`, nên lọc trước khi lấy — không lấy hết rồi lọc
    expect(where.review.room.id).toBe('room-9');
  });

  it('AC-QA-027: lọc theo quận khớp một phần địa chỉ', async () => {
    const prisma = makePrisma([], []);

    await listQaForAdmin(prisma, admin, { district: 'Quận 1' });

    const findMany = (
      prisma as unknown as { reviewAnswer: { findMany: jest.Mock } }
    ).reviewAnswer.findMany;
    const where = findMany.mock.calls[0][0].where as {
      review: { room: { address: { contains: string } } };
    };
    expect(where.review.room.address.contains).toBe('Quận 1');
  });

  // Không lọc gì thì `where` không có điều kiện thừa
  it('AC-QA-028: không lọc thì không thêm điều kiện tin', async () => {
    const prisma = makePrisma([], []);

    await listQaForAdmin(prisma, admin);

    const findMany = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany;
    const where = findMany.mock.calls[0][0].where as Record<string, unknown>;
    expect(where.review).toBeUndefined();
  });
});
