import {
  FRAUD_THRESHOLDS,
  LISTING_WEIGHTS,
  REVIEW_WEIGHTS,
  clampScore,
  fraudThresholds,
  listingWeight,
  reviewWeight,
  scoreToAction,
  weightOf,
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

  // ENG-017: chỉnh ngưỡng bằng biến môi trường, không cần deploy lại
  describe('ngưỡng từ biến môi trường', () => {
    const originalReject = process.env.FRAUD_REJECT_SCORE;
    const originalFlag = process.env.FRAUD_FLAG_SCORE;

    afterEach(() => {
      if (originalReject === undefined) delete process.env.FRAUD_REJECT_SCORE;
      else process.env.FRAUD_REJECT_SCORE = originalReject;
      if (originalFlag === undefined) delete process.env.FRAUD_FLAG_SCORE;
      else process.env.FRAUD_FLAG_SCORE = originalFlag;
    });

    it('không đặt biến thì dùng mặc định 80/60', () => {
      delete process.env.FRAUD_REJECT_SCORE;
      delete process.env.FRAUD_FLAG_SCORE;

      expect(fraudThresholds()).toEqual({ reject: 80, flag: 60, max: 100 });
    });

    it('biến môi trường đổi được ngưỡng và có hiệu lực ngay', () => {
      process.env.FRAUD_REJECT_SCORE = '90';
      process.env.FRAUD_FLAG_SCORE = '70';

      expect(scoreToAction(75)).toBe('flag');
      expect(scoreToAction(85)).toBe('flag');
      expect(scoreToAction(90)).toBe('reject');
    });

    it('giá trị sai hoặc ngoài dải thì dùng mặc định, không ném', () => {
      process.env.FRAUD_REJECT_SCORE = 'khong-phai-so';
      process.env.FRAUD_FLAG_SCORE = '999';

      // Cả hai đều hỏng/ngoài dải nên về mặc định 80/60
      expect(fraudThresholds()).toEqual({ reject: 80, flag: 60, max: 100 });
    });

    it('flag luôn ≤ reject để không có vùng chồng lấn', () => {
      process.env.FRAUD_REJECT_SCORE = '50';
      process.env.FRAUD_FLAG_SCORE = '80';

      const thresholds = fraudThresholds();
      expect(thresholds.flag).toBeLessThanOrEqual(thresholds.reject);
    });
  });

  /**
   * `ENG-017` phần còn lại: **trọng số từng luật** cũng đọc được từ biến môi
   * trường. Ngưỡng đã chỉnh được, nhưng khi một luật gây báo oan hàng loạt thì
   * cách duy nhất để bớt đau là hạ trọng số của đúng luật đó — trước đây phải
   * build lại và deploy.
   */
  describe('trọng số từng luật từ env (ENG-017)', () => {
    const touched: string[] = [];

    function setEnv(name: string, value: string) {
      process.env[name] = value;
      touched.push(name);
    }

    afterEach(() => {
      for (const name of touched.splice(0)) delete process.env[name];
    });

    it('AC-FRAUD-050: không có biến môi trường thì dùng hằng số', () => {
      expect(weightOf('FRAUD_W_TEST', 25)).toBe(25);
      expect(listingWeight('newAccountUnderDay')).toBe(
        LISTING_WEIGHTS.newAccountUnderDay,
      );
    });

    // Tên biến suy ra từ tên luật — phải đoán được, không phải tra tài liệu
    it('AC-FRAUD-051: tên biến là FRAUD_W_<TÊN_LUẬT> viết HOA', () => {
      setEnv('FRAUD_W_NEW_ACCOUNT_UNDER_DAY', '5');

      expect(listingWeight('newAccountUnderDay')).toBe(5);
    });

    it('AC-FRAUD-052: đổi được trọng số luật đánh giá', () => {
      setEnv('FRAUD_W_SELF_REVIEW', '10');

      expect(reviewWeight('selfReview')).toBe(10);
    });

    // Cấu hình hỏng không được làm sập việc chấm gian lận
    it('AC-FRAUD-053: giá trị sai hoặc ngoài dải thì dùng mặc định', () => {
      setEnv('FRAUD_W_NO_IMAGES', 'khong-phai-so');
      expect(listingWeight('noImages')).toBe(LISTING_WEIGHTS.noImages);

      setEnv('FRAUD_W_NO_IMAGES', '9999');
      expect(listingWeight('noImages')).toBe(LISTING_WEIGHTS.noImages);

      setEnv('FRAUD_W_NO_IMAGES', '-5');
      expect(listingWeight('noImages')).toBe(LISTING_WEIGHTS.noImages);
    });

    // Đặt 0 là hợp lệ: tắt hẳn một luật trong lúc điều tra báo oan
    it('AC-FRAUD-054: đặt 0 để tắt hẳn một luật', () => {
      setEnv('FRAUD_W_EXIF_MISSING', '0');

      expect(listingWeight('exifMissing')).toBe(0);
    });
  });
});
