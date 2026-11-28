import {
  FRAUD_THRESHOLDS,
  LISTING_WEIGHTS,
  REVIEW_WEIGHTS,
  clampScore,
  scoreToAction,
} from './fraud.config';

/**
 * ENG-017: trọng số và ngưỡng chấm gian lận tập trung một chỗ, dùng chung cho
 * tin đăng và đánh giá (`BR-FRAUD-009`).
 */
describe('fraud.config (ENG-017)', () => {
  // REQ: BR-FRAUD-001 (ngưỡng 60 gắn cờ, 80 ẩn)
  it('AC-FRAUD-010: ngưỡng 60 gắn cờ, 80 ẩn, dưới 60 duyệt', () => {
    expect(FRAUD_THRESHOLDS.flag).toBe(60);
    expect(FRAUD_THRESHOLDS.reject).toBe(80);

    expect(scoreToAction(0)).toBe('approve');
    expect(scoreToAction(59)).toBe('approve');
    expect(scoreToAction(60)).toBe('flag');
    expect(scoreToAction(79)).toBe('flag');
    expect(scoreToAction(80)).toBe('reject');
    expect(scoreToAction(150)).toBe('reject');
  });

  it('chặn điểm ở trần 100, không âm', () => {
    expect(clampScore(150)).toBe(100);
    expect(clampScore(100)).toBe(100);
    expect(clampScore(45)).toBe(45);
  });

  it('hai bộ trọng số đều khai báo, không có giá trị âm', () => {
    for (const weights of [LISTING_WEIGHTS, REVIEW_WEIGHTS]) {
      const values = Object.values(weights);
      expect(values.length).toBeGreaterThan(0);
      expect(
        values.every((value) => typeof value === 'number' && value >= 0),
      ).toBe(true);
    }
  });

  it('tự đánh giá phòng mình bị phạt nặng nhất trong bộ đánh giá', () => {
    const maxOther = Math.max(
      ...Object.entries(REVIEW_WEIGHTS)
        .filter(([key]) => key !== 'selfReview')
        .map(([, value]) => value),
    );

    expect(REVIEW_WEIGHTS.selfReview).toBeGreaterThan(maxOther);
    expect(REVIEW_WEIGHTS.selfReview).toBeLessThan(FRAUD_THRESHOLDS.flag);
  });

  it('trùng ảnh của chủ khác một mình đã đủ gắn cờ tin đăng', () => {
    expect(LISTING_WEIGHTS.duplicateOtherOwner).toBeGreaterThanOrEqual(
      FRAUD_THRESHOLDS.flag,
    );
  });

  it('mọi trọng số đều không vượt trần điểm', () => {
    for (const weights of [LISTING_WEIGHTS, REVIEW_WEIGHTS]) {
      expect(
        Object.values(weights).every((value) => value <= FRAUD_THRESHOLDS.max),
      ).toBe(true);
    }
  });
});
