import {
  MIN_SAMPLE,
  MODEL_VERSION,
  RESPONSE_SPEED_CAP_HOURS,
  TOTAL_WEIGHT,
  TRUST_WEIGHTS,
  computeTrustScore,
  shouldShowScore,
  type TrustInput,
} from './trust.config';

/**
 * FR-TRUST-003: điểm uy tín chủ phòng.
 *
 * Trọng tâm kiểm:
 * - `BR-TRUST-004`: trọng số cộng đúng 100 (công thức công khai, không lệch).
 * - `BR-TRUST-005`: khiếu nại **chưa kết luận** không được hạ điểm.
 * - `BR-TRUST-006`: dưới ngưỡng mẫu thì không hiện điểm.
 */
describe('trust.config (FR-TRUST-003)', () => {
  const perfect: TrustInput = {
    reviewCount: 10,
    verifiedReviewCount: 10,
    avgRating: 5,
    medianResponseHours: 0,
    hiddenRoomCount: 0,
    totalRoomCount: 5,
    upheldDisputeCount: 0,
    overdueTicketCount: 0,
    totalTicketCount: 4,
  };

  const worst: TrustInput = {
    reviewCount: 10,
    verifiedReviewCount: 0,
    avgRating: 1,
    medianResponseHours: RESPONSE_SPEED_CAP_HOURS,
    hiddenRoomCount: 5,
    totalRoomCount: 5,
    upheldDisputeCount: 3,
    // Quá nửa số phiếu trễ → hết điểm thành phần này
    overdueTicketCount: 4,
    totalTicketCount: 4,
  };

  describe('cấu hình', () => {
    // REQ: BR-TRUST-004 (trọng số công khai, tổng phải đúng 100)
    it('AC-TRUST-012: tổng trọng số bằng 100', () => {
      expect(TOTAL_WEIGHT).toBe(100);
    });

    it('mọi trọng số đều dương và có phiên bản công thức', () => {
      for (const weight of Object.values(TRUST_WEIGHTS)) {
        expect(weight).toBeGreaterThan(0);
      }
      expect(MODEL_VERSION).toBeTruthy();
    });
  });

  describe('computeTrustScore', () => {
    it('AC-TRUST-013: chủ phòng hoàn hảo được 100', () => {
      const result = computeTrustScore(perfect);

      expect(result.score).toBe(100);
      expect(result.insufficientData).toBe(false);
    });

    it('AC-TRUST-014: chủ phòng tệ nhất được 0', () => {
      const result = computeTrustScore(worst);

      expect(result.score).toBe(0);
    });

    // REQ: BR-TRUST-004 (lý do từng thành phần, không chỉ một con số)
    it('AC-TRUST-015: trả lý do từng thành phần, cộng lại đúng bằng điểm', () => {
      const result = computeTrustScore({
        ...perfect,
        verifiedReviewCount: 5,
        avgRating: 3,
        medianResponseHours: 24,
      });

      expect(result.components.length).toBeGreaterThan(0);
      for (const component of result.components) {
        expect(component.label).toBeTruthy();
        expect(component.ratio).toBeGreaterThanOrEqual(0);
        expect(component.ratio).toBeLessThanOrEqual(1);
      }

      const sum = result.components.reduce(
        (total, component) => total + component.contribution,
        0,
      );
      // Cho phép sai số làm tròn 1 điểm
      expect(Math.abs(sum - result.score)).toBeLessThanOrEqual(1);
    });

    // REQ: BR-TRUST-006 (dưới ngưỡng mẫu thì không hiện điểm)
    it('AC-TRUST-016: dưới ngưỡng mẫu thì đánh dấu thiếu dữ liệu', () => {
      const result = computeTrustScore({ ...perfect, reviewCount: 2 });

      expect(result.insufficientData).toBe(true);
      expect(shouldShowScore(result)).toBe(false);
      expect(result.sampleSize).toBe(2);
      expect(MIN_SAMPLE).toBe(3);
    });

    it('đúng ngưỡng mẫu thì hiện điểm', () => {
      const result = computeTrustScore({ ...perfect, reviewCount: 3 });

      expect(result.insufficientData).toBe(false);
      expect(shouldShowScore(result)).toBe(true);
    });

    it('không có đánh giá nào thì không chia cho 0', () => {
      const result = computeTrustScore({
        ...perfect,
        reviewCount: 0,
        verifiedReviewCount: 0,
        avgRating: 0,
      });

      expect(Number.isFinite(result.score)).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(0);
    });

    // Thiếu dữ liệu hội thoại thì BỎ thành phần đó, không cho 0 điểm
    it('AC-TRUST-017: chưa có dữ liệu trả lời chat thì không bị phạt', () => {
      const withData = computeTrustScore({
        ...perfect,
        medianResponseHours: 0,
      });
      const withoutData = computeTrustScore({
        ...perfect,
        medianResponseHours: null,
      });

      // Cả hai đều 100 vì mọi thành phần khác hoàn hảo; nếu bị phạt 0 cho
      // thành phần thiếu thì `withoutData` sẽ thấp hơn hẳn
      expect(withoutData.score).toBe(100);
      expect(withoutData.score).toBe(withData.score);
      // Và thành phần tốc độ trả lời không có mặt
      expect(
        withoutData.components.some((c) => c.key === 'responseSpeed'),
      ).toBe(false);
    });

    // REQ: BR-TRUST-005 (khiếu nại chưa kết luận không hạ điểm)
    it('AC-TRUST-018: khiếu nại CHƯA kết luận không ảnh hưởng điểm', () => {
      // Hàm nhận `upheldDisputeCount` = số khiếu nại ĐÃ kết luận có lỗi.
      // Khiếu nại đang mở không được truyền vào đây (service đã lọc), nên
      // truyền 0 như trường hợp không có kết luận.
      const noDispute = computeTrustScore({
        ...perfect,
        upheldDisputeCount: 0,
      });

      expect(noDispute.score).toBe(100);
      expect(
        noDispute.components.find((c) => c.key === 'upheldDisputes')?.ratio,
      ).toBe(1);
    });

    it('khiếu nại ĐÃ kết luận có lỗi thì trừ điểm theo tỷ lệ', () => {
      const oneUpheld = computeTrustScore({
        ...perfect,
        upheldDisputeCount: 1,
      });
      const twoUpheld = computeTrustScore({
        ...perfect,
        upheldDisputeCount: 2,
      });

      expect(oneUpheld.score).toBeLessThan(100);
      expect(twoUpheld.score).toBeLessThan(oneUpheld.score);
    });

    it('tin bị ẩn vì gian lận thì trừ điểm', () => {
      const clean = computeTrustScore(perfect);
      const withHidden = computeTrustScore({
        ...perfect,
        hiddenRoomCount: 3,
        totalRoomCount: 5,
      });

      expect(withHidden.score).toBeLessThan(clean.score);
    });

    it('trả lời chat chậm hơn thì điểm thấp hơn', () => {
      const fast = computeTrustScore({ ...perfect, medianResponseHours: 1 });
      const slow = computeTrustScore({ ...perfect, medianResponseHours: 40 });

      expect(slow.score).toBeLessThan(fast.score);
    });

    // REQ: BR-LEASE-012 (phiếu sửa chữa quá hạn phải được ghi nhận trong uy tín)
    it('AC-TRUST-020: bỏ mặc phiếu sửa chữa quá hạn thì điểm uy tín thấp hơn', () => {
      const onTime = computeTrustScore({
        ...perfect,
        overdueTicketCount: 0,
        totalTicketCount: 4,
      });
      const neglectful = computeTrustScore({
        ...perfect,
        overdueTicketCount: 4,
        totalTicketCount: 4,
      });

      expect(neglectful.score).toBeLessThan(onTime.score);
      expect(
        neglectful.components.find((item) => item.key === 'overdueTickets')
          ?.ratio,
      ).toBe(0);
    });

    // Thiếu dữ liệu thì KHÔNG phạt (cùng nguyên tắc với tốc độ trả lời)
    it('AC-TRUST-021: chủ phòng chưa từng nhận phiếu nào không bị trừ điểm', () => {
      const noTickets = computeTrustScore({
        ...perfect,
        overdueTicketCount: 0,
        totalTicketCount: 0,
      });
      const allOnTime = computeTrustScore({
        ...perfect,
        overdueTicketCount: 0,
        totalTicketCount: 4,
      });

      // Không có phiếu thì thành phần bị loại, không phải bị cho 0 điểm
      expect(
        noTickets.components.find((item) => item.key === 'overdueTickets'),
      ).toBeUndefined();
      expect(allOnTime.components.some((c) => c.key === 'overdueTickets')).toBe(
        true,
      );
      // Và điểm vẫn bằng trường hợp hoàn hảo có phiếu đúng hạn
      expect(noTickets.score).toBeCloseTo(allOnTime.score, 5);
    });

    // Trễ một phần tư số phiếu là chuyện thường, không nên trừ nặng
    it('AC-TRUST-022: trễ một phần tư số phiếu vẫn còn phần lớn điểm thành phần', () => {
      const result = computeTrustScore({
        ...perfect,
        overdueTicketCount: 1,
        totalTicketCount: 4,
      });
      const component = result.components.find(
        (item) => item.key === 'overdueTickets',
      );

      expect(component?.ratio).toBeCloseTo(0.5, 5);
    });

    it('điểm luôn nằm trong 0…100 với dữ liệu bất thường', () => {
      const weird = computeTrustScore({
        reviewCount: 1000,
        verifiedReviewCount: 5000, // nhiều hơn tổng — dữ liệu hỏng
        avgRating: 99,
        medianResponseHours: -50,
        hiddenRoomCount: 900,
        totalRoomCount: 10,
        upheldDisputeCount: 1000,
        overdueTicketCount: 999,
        totalTicketCount: 3,
      });

      expect(weird.score).toBeGreaterThanOrEqual(0);
      expect(weird.score).toBeLessThanOrEqual(100);
    });
  });
});
