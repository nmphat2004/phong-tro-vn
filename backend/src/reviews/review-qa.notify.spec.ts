import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { moderateAnswer, moderateQuestion } from './review-qa';

/**
 * `ENG-037` — duyệt câu hỏi/đáp phải báo cho người đã viết.
 *
 * Lỗi cũ: `moderateQuestion`/`moderateAnswer` chỉ đổi `status`. Người hỏi không
 * biết câu mình đã hiện công khai hay bị từ chối — họ tưởng bị bỏ qua. Cùng lỗi
 * đã sửa cho khiếu nại (`DISPUTE_RESOLVED`).
 */
describe('Duyệt hỏi đáp báo cho người viết (ENG-037)', () => {
  const admin = { id: 'admin1', role: 'ADMIN' };
  const stranger = { id: 'u9', role: 'RENTER' };

  function makePrisma() {
    return {
      reviewQuestion: {
        update: jest.fn().mockResolvedValue({
          id: 'q1',
          authorId: 'author1',
          reviewId: 'r1',
          content: 'Phòng này cách âm thế nào ạ?',
          status: 'APPROVED',
          // `ENG-037`: cần roomId để thông báo trỏ đúng tin
          review: { roomId: 'room-1' },
        }),
      },
      reviewAnswer: {
        update: jest.fn().mockResolvedValue({
          id: 'a1',
          authorId: 'owner1',
          content: 'Cách âm khá tốt, mình ở tầng 3 không nghe gì.',
          status: 'APPROVED',
          question: { id: 'q1', reviewId: 'r1', review: { roomId: 'room-1' } },
        }),
      },
      notification: {
        create: jest.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaService;
  }

  // REQ: BR-ADMIN-007, ENG-037
  it('AC-QA-040: duyệt câu hỏi thì báo người đã hỏi', async () => {
    const prisma = makePrisma();

    await moderateQuestion(prisma, 'q1', admin, 'APPROVED');

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    expect(create).toHaveBeenCalledTimes(1);

    const data = create.mock.calls[0][0].data as {
      userId: string;
      type: string;
      title: string;
      content: string;
    };
    expect(data.userId).toBe('author1');
    expect(data.type).toBe('QA_APPROVED');
    expect(data.title).toContain('đã được đăng');
    expect(data.content).toContain('cách âm');
  });

  it('AC-QA-041: từ chối câu hỏi thì báo với lý do khác', async () => {
    const prisma = makePrisma();
    (
      prisma as unknown as { reviewQuestion: { update: jest.Mock } }
    ).reviewQuestion.update.mockResolvedValue({
      id: 'q1',
      authorId: 'author1',
      reviewId: 'r1',
      content: 'Số điện thoại chủ là gì?',
      status: 'REJECTED',
      review: { roomId: 'room-1' },
    });

    await moderateQuestion(prisma, 'q1', admin, 'REJECTED');

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    const data = create.mock.calls[0][0].data as {
      type: string;
      title: string;
      content: string;
    };
    expect(data.type).toBe('QA_REJECTED');
    expect(data.title).toContain('chưa được đăng');
    // Nói rõ vì sao, không chỉ nói "không được duyệt"
    expect(data.content).toContain('quy định nội dung');
  });

  it('AC-QA-042: duyệt câu trả lời thì báo người đã trả lời', async () => {
    const prisma = makePrisma();

    await moderateAnswer(prisma, 'a1', admin, 'APPROVED');

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    const data = create.mock.calls[0][0].data as {
      userId: string;
      title: string;
    };
    expect(data.userId).toBe('owner1');
    // Câu trả lời khác câu hỏi trong tiêu đề — người dùng đọc là hiểu
    expect(data.title).toContain('Câu trả lời');
  });

  // Mất thông báo không được làm hỏng việc duyệt
  it('AC-QA-043: gửi thông báo lỗi thì việc duyệt vẫn thành công', async () => {
    const prisma = makePrisma();
    (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create.mockRejectedValue(new Error('CSDL lỗi'));

    await expect(
      moderateQuestion(prisma, 'q1', admin, 'APPROVED'),
    ).resolves.toBeDefined();
  });

  // Người không có quyền thì không duyệt và không gửi thông báo
  it('AC-QA-044: người thường không duyệt được và không có thông báo nào', async () => {
    const prisma = makePrisma();

    await expect(
      moderateQuestion(prisma, 'q1', stranger, 'APPROVED'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    expect(create).not.toHaveBeenCalled();
  });

  /**
   * `ENG-037`: link phải dẫn tới **đúng chỗ**.
   *
   * Trước đây là `/rooms?review=<id>` — `/rooms` **không** đọc `?review=`, nên
   * bấm vào chỉ ra danh sách tin: người dùng không thấy câu của mình đâu và
   * tưởng thông báo sai.
   */
  it('AC-QA-045: link trỏ tới trang chi tiết tin, không phải danh sách', async () => {
    const prisma = makePrisma();

    await moderateQuestion(prisma, 'q1', admin, 'APPROVED');

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    const data = create.mock.calls[0][0].data as { link: string };
    expect(data.link).toBe('/rooms/room-1#review-r1');
    // Không được quay lại dạng cũ
    expect(data.link).not.toBe('/rooms?review=r1');
  });

  // Câu trả lời cũng phải trỏ đúng tin của đánh giá (trước đây gửi null)
  it('AC-QA-046: duyệt câu trả lời cũng trỏ đúng tin', async () => {
    const prisma = makePrisma();

    await moderateAnswer(prisma, 'a1', admin, 'APPROVED');

    const create = (
      prisma as unknown as { notification: { create: jest.Mock } }
    ).notification.create;
    const data = create.mock.calls[0][0].data as { link: string };
    expect(data.link).toBe('/rooms/room-1#review-r1');
  });
});
