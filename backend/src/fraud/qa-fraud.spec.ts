import { REVIEW_WEIGHTS, fraudThresholds } from './fraud.config';
import { QA_BULK_HEAVY, QA_BULK_LIGHT, scoreQaContent } from './qa-fraud';

/**
 * `BR-REVIEW-013` — câu hỏi/đáp dưới đánh giá cũng phải **qua `fraud`**, không
 * chỉ qua kiểm duyệt.
 *
 * Trước đây Q&A chỉ lưu `PENDING` rồi chờ admin. Kiểm duyệt là hàng chờ của
 * người; nội dung rác vẫn vào hàng và admin phải bấm từ chối từng cái. Luật này
 * buộc nội dung rác bị chặn **trước** khi tới admin.
 */
describe('scoreQaContent (BR-REVIEW-013)', () => {
  /** Đầu vào "sạch": tài khoản cũ, nội dung dài, không dội. */
  function clean(
    overrides: Partial<Parameters<typeof scoreQaContent>[0]> = {},
  ) {
    return {
      content:
        'Phòng này cách âm thế nào ạ? Mình làm ca đêm nên cần biết tiếng ồn.',
      accountAgeDays: 30,
      isSelfInteraction: false,
      sentInLastDay: 1,
      ...overrides,
    };
  }

  it('AC-QA-010: nội dung bình thường của tài khoản cũ được duyệt', () => {
    const result = scoreQaContent(clean());

    expect(result.score).toBe(0);
    expect(result.action).toBe('approve');
    expect(result.reasons).toEqual([]);
  });

  // REQ: BR-REVIEW-013 + BR-REVIEW-012 (từ khoá kéo sang kênh riêng cũng là rác)
  it('AC-QA-011: từ khoá "ib"/"zalo" bị trừ điểm', () => {
    const result = scoreQaContent(
      clean({ content: 'Phòng còn không, ib zalo mình nhé' }),
    );

    expect(result.details.spamKeyword).toBe(REVIEW_WEIGHTS.spamKeyword);
    expect(result.reasons.join(' ')).toContain('kênh riêng');
  });

  it('AC-QA-012: nội dung dưới 15 ký tự bị trừ điểm, rỗng bị trừ nặng hơn', () => {
    const short = scoreQaContent(clean({ content: 'Còn phòng?' }));
    const empty = scoreQaContent(clean({ content: '   ' }));

    expect(short.details.shortContent).toBe(REVIEW_WEIGHTS.shortComment);
    expect(empty.details.shortContent).toBe(REVIEW_WEIGHTS.emptyComment);
    expect(empty.score).toBeGreaterThan(short.score);
  });

  it('AC-QA-013: tài khoản tạo trong 24 giờ bị trừ điểm nhiều hơn dưới 7 ngày', () => {
    const today = scoreQaContent(clean({ accountAgeDays: 0.1 }));
    const week = scoreQaContent(clean({ accountAgeDays: 3 }));

    expect(today.details.newAccount).toBe(REVIEW_WEIGHTS.accountUnderDay);
    expect(week.details.newAccount).toBe(REVIEW_WEIGHTS.accountUnderWeek);
    expect(today.score).toBeGreaterThan(week.score);
  });

  it('AC-QA-014: tự hỏi/tự trả lời đánh giá của chính mình bị trừ nặng', () => {
    const result = scoreQaContent(clean({ isSelfInteraction: true }));

    expect(result.details.selfInteraction).toBe(REVIEW_WEIGHTS.selfReview);
    expect(result.reasons.join(' ')).toContain('chính mình');
  });

  it('AC-QA-015: dội nội dung trong 24 giờ bị trừ theo mức', () => {
    const light = scoreQaContent(clean({ sentInLastDay: QA_BULK_LIGHT }));
    const heavy = scoreQaContent(clean({ sentInLastDay: QA_BULK_HEAVY }));

    expect(light.details.bulk).toBe(REVIEW_WEIGHTS.speedLight);
    expect(heavy.details.bulk).toBe(REVIEW_WEIGHTS.speedHeavy);
  });

  // REQ: BR-FRAUD-002 (mức reject nghĩa là nội dung không được sống trên hệ thống)
  it('AC-QA-016: cộng dồn nhiều tín hiệu thì ra mức reject, không chỉ flag', () => {
    const result = scoreQaContent(
      clean({
        content: 'ib zalo',
        accountAgeDays: 0.1,
        isSelfInteraction: true,
        sentInLastDay: 10,
      }),
    );

    expect(result.action).toBe('reject');
    expect(result.score).toBeGreaterThanOrEqual(fraudThresholds().reject);
  });

  // REQ: BR-FRAUD-001 (điểm chặn ở 100)
  it('AC-QA-017: điểm luôn bị chặn ở trần, không vượt 100', () => {
    const result = scoreQaContent(
      clean({
        content: '',
        accountAgeDays: 0,
        isSelfInteraction: true,
        sentInLastDay: 50,
      }),
    );

    expect(result.score).toBeLessThanOrEqual(100);
  });
});
