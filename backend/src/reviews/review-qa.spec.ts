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
        reviewQuestion: {
          create: jest
            .fn()
            .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
              Promise.resolve({ id: 'q1', ...data }),
            ),
        },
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
  });

  describe('answerQuestion', () => {
    function makePrisma(options: { authorId?: string; ownerId?: string } = {}) {
      return {
        reviewQuestion: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'q1',
            review: {
              reviewerId: options.authorId ?? 'u1',
              room: { ownerId: options.ownerId ?? 'owner1' },
            },
          }),
        },
        reviewAnswer: {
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
      const prisma = {
        reviewQuestion: {
          update: jest.fn().mockResolvedValue({ id: 'q1', status: 'APPROVED' }),
        },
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
