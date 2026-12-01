import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  QA_PAGE_SIZE,
  approveAllPendingQa,
  listQaForAdmin,
} from './review-qa.admin';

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

/**
 * `ENG-037` — lọc theo khoảng ngày và duyệt hàng loạt.
 *
 * Vì sao cần: khi tồn nhiều câu hỏi, admin xử lý **theo lô** ("câu hỏi của tuần
 * trước") chứ không duyệt rải rác. Không lọc được theo ngày thì phải cuộn tay để
 * tìm mốc, và không kiểm được hàng chờ có cũ hay không.
 */
describe('lọc ngày và duyệt hàng loạt (ENG-037)', () => {
  const admin = { id: 'admin1', role: 'ADMIN' };
  const renter = { id: 'u1', role: 'RENTER' };

  function makePrisma() {
    return {
      reviewQuestion: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      reviewAnswer: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    } as unknown as PrismaService;
  }

  it('AC-QA-040: from/to đổi thành khoảng createdAt ở tầng CSDL', async () => {
    const prisma = makePrisma();

    await listQaForAdmin(prisma, admin, {
      from: '2026-11-01',
      to: '2026-11-30',
    });

    const where = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany.mock.calls[0][0].where as {
      createdAt: { gte: Date; lt: Date };
    };
    expect(where.createdAt.gte.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    /**
     * "đến 30/11" phải BAO GỒM ngày 30/11, nên dùng `lt` mốc 00:00 ngày 1/12 —
     * nếu dùng `lte` mốc 00:00 ngày 30 thì mất toàn bộ bản ghi trong ngày 30.
     */
    expect(where.createdAt.lt.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('AC-QA-041: không truyền ngày thì không lọc createdAt', async () => {
    const prisma = makePrisma();

    await listQaForAdmin(prisma, admin);

    const where = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany.mock.calls[0][0].where as Record<string, unknown>;
    expect(where.createdAt).toBeUndefined();
  });

  // Ngày sai không được làm hỏng cả trang duyệt
  it('AC-QA-042: ngày không hợp lệ thì bỏ qua, không ném lỗi', async () => {
    const prisma = makePrisma();

    await expect(
      listQaForAdmin(prisma, admin, { from: 'khong-phai-ngay' }),
    ).resolves.toBeDefined();

    const where = (
      prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
    ).reviewQuestion.findMany.mock.calls[0][0].where as Record<string, unknown>;
    expect(where.createdAt).toBeUndefined();
  });

  it('AC-QA-043: duyệt tất cả trả số bản ghi thật đã duyệt', async () => {
    const prisma = makePrisma();

    const result = await approveAllPendingQa(prisma, admin);

    expect(result).toEqual({ questions: 3, answers: 2 });
  });

  /**
   * Chỉ duyệt trong phạm vi đã lọc. Duyệt cả bảng thì một cú bấm sai xoá mất việc
   * cần làm của người khác — không lấy lại được.
   */
  it('AC-QA-044: duyệt tất cả CHỈ trong phạm vi lọc roomId', async () => {
    const prisma = makePrisma();

    await approveAllPendingQa(prisma, admin, { roomId: 'room-1' });

    const where = (
      prisma as unknown as { reviewQuestion: { updateMany: jest.Mock } }
    ).reviewQuestion.updateMany.mock.calls[0][0].where as Record<
      string,
      unknown
    >;
    expect(where.status).toBe('PENDING');
    expect(where.review).toEqual({ room: { id: 'room-1' } });
  });

  it('AC-QA-045: người không có quyền duyệt thì bị chặn', async () => {
    const prisma = makePrisma();

    await expect(approveAllPendingQa(prisma, renter)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
