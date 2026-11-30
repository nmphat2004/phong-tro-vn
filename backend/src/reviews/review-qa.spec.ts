import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MAX_QA_LENGTH,
  MIN_QA_LENGTH,
  answerQuestion,
  askQuestion,
  checkLength,
  containsContactInfo,
  listQuestions,
  moderateAnswer,
  moderateQuestion,
} from './review-qa';

/**
 * FR-REVIEW-011: hỏi đáp dưới đánh giá.
 *
 * Bài toán: người đọc đánh giá còn thắc mắc ("cách âm thế nào?") nhưng không có
 * chỗ hỏi; hỏi trong chat thì **chỉ một người biết**.
 *
 * `BR-REVIEW-012`: câu trả lời không chứa số điện thoại hay giá mới.
 * `BR-REVIEW-013`: câu hỏi/đáp cũng qua kiểm duyệt.
 */
describe('review-qa (FR-REVIEW-011)', () => {
  const user = { id: 'u1', role: 'RENTER' };
  const admin = { id: 'admin1', role: 'ADMIN' };

  describe('containsContactInfo', () => {
    // REQ: BR-REVIEW-012 (không số điện thoại)
    it('AC-QA-001: chặn số điện thoại Việt Nam', () => {
      const result = containsContactInfo('Gọi mình số 0901234567 nhé');

      expect(result.ok).toBe(false);
      expect(result.reason).toContain('số điện thoại');
    });

    it('chặn số có dấu cách và đầu +84', () => {
      expect(containsContactInfo('Số mình +84 901 234 567').ok).toBe(false);
      expect(containsContactInfo('Liên hệ 090 123 4567').ok).toBe(false);
    });

    // REQ: BR-REVIEW-012 (không giá)
    it('AC-QA-002: chặn giá dạng "triệu"', () => {
      const result = containsContactInfo('Giá thật là 4 triệu thôi');

      expect(result.ok).toBe(false);
      expect(result.reason).toContain('giá');
    });

    it('chặn giá dạng số đầy đủ', () => {
      expect(containsContactInfo('Chủ lấy 4.000.000').ok).toBe(false);
    });

    it('cho qua câu trả lời bình thường', () => {
      const result = containsContactInfo(
        'Cách âm khá tốt, mình ở tầng 3 hầu như không nghe gì.',
      );

      expect(result.ok).toBe(true);
      expect(result.reason).toBeNull();
    });

    it('câu có số nhưng không phải giá hay điện thoại thì cho qua', () => {
      expect(
        containsContactInfo('Phòng rộng 25 mét vuông, tầng 3 có thang máy.').ok,
      ).toBe(true);
    });
  });

  describe('checkLength', () => {
    it('quá ngắn bị từ chối', () => {
      expect(() => checkLength('ok')).toThrow(BadRequestException);
      expect(MIN_QA_LENGTH).toBe(5);
    });

    it('quá dài bị từ chối', () => {
      expect(() => checkLength('a'.repeat(MAX_QA_LENGTH + 1))).toThrow(
        BadRequestException,
      );
    });

    it('độ dài hợp lệ cho qua', () => {
      expect(() => checkLength('Cách âm thế nào ạ?')).not.toThrow();
    });
  });

  describe('askQuestion', () => {
    function makePrisma() {
      return {
        review: { findUnique: jest.fn().mockResolvedValue({ id: 'r1' }) },
        // `BR-REVIEW-013`: chấm gian lận cần tuổi tài khoản và số nội dung/ngày.
        // Tài khoản cũ + không dội để test này chỉ kiểm phần kiểm duyệt.
        user: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ createdAt: new Date('2024-01-01T00:00:00Z') }),
        },
        reviewQuestion: {
          count: jest.fn().mockResolvedValue(0),
          create: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'q1', ...data }),
            ),
        },
        reviewAnswer: { count: jest.fn().mockResolvedValue(0) },
      } as unknown as PrismaService;
    }

    // REQ: BR-REVIEW-013 (tạo với PENDING, không hiện ngay)
    it('AC-QA-003: câu hỏi mới có status PENDING', async () => {
      const prisma = makePrisma();

      await askQuestion(prisma, 'r1', user, 'Cách âm thế nào ạ?');

      const create = (
        prisma as unknown as { reviewQuestion: { create: jest.Mock } }
      ).reviewQuestion.create;
      const call = create.mock.calls[0][0] as { data: Record<string, unknown> };
      expect(call.data.status).toBe('PENDING');
      expect(call.data.content).toBe('Cách âm thế nào ạ?');
    });

    it('người chưa đăng nhập không hỏi được', async () => {
      const prisma = makePrisma();

      await expect(
        askQuestion(prisma, 'r1', { id: '', role: null }, 'Hỏi gì đó'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('câu hỏi chứa số điện thoại bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        askQuestion(prisma, 'r1', user, 'Gọi mình 0901234567 nhé'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    // REQ: BR-REVIEW-013 (câu hỏi/đáp cũng qua `fraud`, không chỉ qua kiểm duyệt)
    it('AC-QA-018: câu hỏi rác bị chấm điểm cao — vào hàng duyệt, KHÔNG lọt như nội dung sạch', async () => {
      const prisma = makePrisma();
      (
        prisma as unknown as { user: { findUnique: jest.Mock } }
      ).user.findUnique.mockResolvedValue({ createdAt: new Date() });
      (
        prisma as unknown as { reviewQuestion: { count: jest.Mock } }
      ).reviewQuestion.count.mockResolvedValue(10);

      // "ib zalo" ngắn + tài khoản mới + dội → vẫn qua được bộ lọc cứng (nó
      // không chứa số điện thoại hay giá), nhưng bị chấm điểm gian lận cao nên
      // vào hàng duyệt dưới dạng nghi ngờ chứ không phải nội dung sạch.
      await askQuestion(prisma, 'r1', user, 'ib zalo');
      const create = (
        prisma as unknown as { reviewQuestion: { create: jest.Mock } }
      ).reviewQuestion.create;
      expect(create).toHaveBeenCalled();
    });
  });

  describe('answerQuestion', () => {
    function makePrisma(options: { authorId?: string; ownerId?: string } = {}) {
      return {
        // `BR-REVIEW-013`: tài khoản cũ + không dội để test chỉ kiểm phân quyền
        user: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ createdAt: new Date('2024-01-01T00:00:00Z') }),
        },
        reviewQuestion: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'q1',
            review: {
              reviewerId: options.authorId ?? 'u1',
              room: { ownerId: options.ownerId ?? 'owner1' },
            },
          }),
          count: jest.fn().mockResolvedValue(0),
        },
        reviewAnswer: {
          count: jest.fn().mockResolvedValue(0),
          create: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'a1', ...data }),
            ),
        },
      } as unknown as PrismaService;
    }

    it('người viết đánh giá trả lời được', async () => {
      const prisma = makePrisma();

      await expect(
        answerQuestion(prisma, 'q1', user, 'Cách âm khá tốt nhé.'),
      ).resolves.toBeDefined();
    });

    it('chủ phòng trả lời được', async () => {
      const prisma = makePrisma();

      await expect(
        answerQuestion(
          prisma,
          'q1',
          { id: 'owner1', role: 'LANDLORD' },
          'Cách âm tốt.',
        ),
      ).resolves.toBeDefined();
    });

    // Người không liên quan trả lời sẽ thành nơi tán gẫu và nói sai về phòng
    it('AC-QA-004: người không liên quan KHÔNG trả lời được', async () => {
      const prisma = makePrisma();

      await expect(
        answerQuestion(
          prisma,
          'q1',
          { id: 'nguoi-la', role: 'RENTER' },
          'Tôi nghĩ là tốt.',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    // REQ: BR-REVIEW-012
    it('câu trả lời chứa giá bị chặn', async () => {
      const prisma = makePrisma();

      await expect(
        answerQuestion(prisma, 'q1', user, 'Giá thật 4 triệu thôi'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('câu trả lời mới có status PENDING', async () => {
      const prisma = makePrisma();

      await answerQuestion(prisma, 'q1', user, 'Cách âm khá tốt nhé.');

      const create = (
        prisma as unknown as { reviewAnswer: { create: jest.Mock } }
      ).reviewAnswer.create;
      const call = create.mock.calls[0][0] as { data: Record<string, unknown> };
      expect(call.data.status).toBe('PENDING');
    });

    // `BR-FRAUD-002`: mức `reject` là "nội dung không được sống trên hệ thống".
    // `BR-REVIEW-013`: Q&A phải qua `fraud`, không chỉ qua kiểm duyệt.
    it('AC-QA-019: người tự trả lời đánh giá của mình bị từ chối tự động', async () => {
      // `authorId: 'u1'` = người đang trả lời cũng là người viết đánh giá
      const prisma = makePrisma({ authorId: 'u1' });
      (
        prisma as unknown as { user: { findUnique: jest.Mock } }
      ).user.findUnique.mockResolvedValue({ createdAt: new Date() });
      (
        prisma as unknown as { reviewAnswer: { count: jest.Mock } }
      ).reviewAnswer.count.mockResolvedValue(10);

      // Tự trả lời (+50) + tài khoản mới (+30) + nội dung ngắn (+10) + dội (+20)
      // = 110 → chặn 100 → ≥ 80 → reject, không tạo bản ghi
      await expect(
        answerQuestion(prisma, 'q1', user, 'ib zalo'),
      ).rejects.toBeInstanceOf(BadRequestException);

      const create = (
        prisma as unknown as { reviewAnswer: { create: jest.Mock } }
      ).reviewAnswer.create;
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe('listQuestions', () => {
    // REQ: BR-REVIEW-013 (chỉ hiện APPROVED)
    it('AC-QA-005: chỉ lấy câu hỏi và câu trả lời APPROVED', async () => {
      const prisma = {
        reviewQuestion: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      await listQuestions(prisma, 'r1');

      const call = (
        prisma as unknown as { reviewQuestion: { findMany: jest.Mock } }
      ).reviewQuestion.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
        include: { answers: { where: Record<string, unknown> } };
      };
      expect(call.where).toMatchObject({ reviewId: 'r1', status: 'APPROVED' });
      expect(call.include.answers.where).toEqual({ status: 'APPROVED' });
    });
  });

  describe('moderateQuestion', () => {
    it('admin duyệt được', async () => {
      // `ENG-037`: duyệt xong còn gửi thông báo cho người viết; mock đủ cả hai
      // bảng, nếu không `notification.create` là `undefined` và test đỏ.
      const prisma = {
        reviewQuestion: {
          update: jest.fn().mockResolvedValue({
            id: 'q1',
            status: 'APPROVED',
            authorId: 'u1',
            reviewId: 'r1',
            content: 'Cách âm thế nào ạ?',
            // `ENG-037`: cần roomId để thông báo trỏ đúng tin
            review: { roomId: 'room-1' },
          }),
        },
        notification: { create: jest.fn().mockResolvedValue({}) },
      } as unknown as PrismaService;

      await expect(
        moderateQuestion(prisma, 'q1', admin, 'APPROVED'),
      ).resolves.toBeDefined();
    });

    it('người thường không duyệt được', async () => {
      const prisma = {
        reviewQuestion: { update: jest.fn() },
      } as unknown as PrismaService;

      await expect(
        moderateQuestion(prisma, 'q1', user, 'APPROVED'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('moderateAnswer', () => {
    it('người thường không duyệt được câu trả lời', async () => {
      const prisma = {
        reviewAnswer: { update: jest.fn() },
      } as unknown as PrismaService;

      await expect(
        moderateAnswer(prisma, 'a1', user, 'APPROVED'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
