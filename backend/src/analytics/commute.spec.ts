import { Prisma } from '@prisma/client';
import {
  ROAD_FACTOR,
  SPEED_BY_PERIOD,
  estimateCommute,
  periodForHour,
  toCoord,
  withinCommute,
} from './commute';

/**
 * FR-SEARCH-001: ước lượng thời gian đi làm.
 *
 * Bài toán: người thuê làm ở Quận 1 nhưng tìm phòng theo giá, rồi phát hiện đi
 * làm 50 phút — sau khi đã dọn vào.
 *
 * Hai luật: `BR-SEARCH-001` luôn ghi là **ước lượng** (kèm câu giải thích phương
 * pháp), `BR-SEARCH-002` **không gọi dịch vụ chỉ đường có phí**.
 */
describe('commute (FR-SEARCH-001)', () => {
  // Quận 1 → Quận 7, TP.HCM
  const quan1 = { lat: 10.7769, lng: 106.7009 };
  const quan7 = { lat: 10.7295, lng: 106.7215 };

  describe('periodForHour', () => {
    it('AC-COMMUTE-001: 7h và 17h là giờ cao điểm', () => {
      expect(periodForHour(7)).toBe('peak');
      expect(periodForHour(17)).toBe('peak');
      expect(periodForHour(6)).toBe('peak');
      expect(periodForHour(8)).toBe('peak');
      expect(periodForHour(16)).toBe('peak');
      expect(periodForHour(18)).toBe('peak');
    });

    it('11h trưa và 22h đêm là ngoài cao điểm', () => {
      expect(periodForHour(11)).toBe('offPeak');
      expect(periodForHour(22)).toBe('offPeak');
      expect(periodForHour(3)).toBe('offPeak');
    });

    it('cao điểm có tốc độ THẤP hơn — kẹt xe', () => {
      expect(SPEED_BY_PERIOD.peak).toBeLessThan(SPEED_BY_PERIOD.offPeak);
    });
  });

  describe('estimateCommute', () => {
    it('AC-COMMUTE-002: trả đủ khoảng cách, số phút và cờ ước lượng', () => {
      const estimate = estimateCommute(quan1, quan7, 'peak');

      expect(estimate).not.toBeNull();
      expect(estimate!.straightKm).toBeGreaterThan(0);
      // Đường đi dài hơn đường chim bay
      expect(estimate!.roadKm).toBeGreaterThan(estimate!.straightKm);
      expect(estimate!.minutes).toBeGreaterThan(0);
      // BR-SEARCH-001: luôn là ước lượng
      expect(estimate!.isEstimate).toBe(true);
    });

    // REQ: BR-SEARCH-001 (phải nói rõ phương pháp, không hứa giờ thật)
    it('AC-COMMUTE-003: câu giải thích nêu phương pháp và nói rõ là ước lượng', () => {
      const estimate = estimateCommute(quan1, quan7, 'peak');

      expect(estimate!.note).toContain('Ước lượng');
      expect(estimate!.note).toContain('đường chim bay');
      expect(estimate!.note).toContain('không phải giờ đi thực tế');
      expect(estimate!.note).toContain(String(ROAD_FACTOR));
    });

    it('giờ cao điểm ra số phút NHIỀU hơn ngoài cao điểm', () => {
      const peak = estimateCommute(quan1, quan7, 'peak')!;
      const offPeak = estimateCommute(quan1, quan7, 'offPeak')!;

      expect(peak.minutes).toBeGreaterThan(offPeak.minutes);
    });

    // Không đoán toạ độ: con số phút sai còn tệ hơn không hiện gì
    it('AC-COMMUTE-004: thiếu toạ độ phòng thì trả null, không đoán', () => {
      expect(
        estimateCommute({ lat: null, lng: null }, quan7, 'peak'),
      ).toBeNull();
      expect(
        estimateCommute(quan1, { lat: null, lng: null }, 'peak'),
      ).toBeNull();
    });

    it('hai điểm cùng chỗ vẫn ít nhất 1 phút', () => {
      const estimate = estimateCommute(quan1, quan1, 'peak');

      expect(estimate!.minutes).toBe(1);
      expect(estimate!.straightKm).toBe(0);
    });

    it('khoảng cách xa ra số phút lớn hơn', () => {
      // Quận 1 → Thủ Đức xa hơn Quận 1 → Quận 7
      const near = estimateCommute(quan1, quan7, 'peak')!;
      const far = estimateCommute(
        quan1,
        { lat: 10.8494, lng: 106.7537 },
        'peak',
      )!;

      expect(far.minutes).toBeGreaterThan(near.minutes);
    });
  });

  describe('withinCommute', () => {
    it('AC-COMMUTE-005: trong hạn thì giữ, quá hạn thì loại', () => {
      const near = withinCommute(quan1, quan7, 60, 'peak');
      const far = withinCommute(
        quan1,
        { lat: 21.0285, lng: 105.8542 },
        60,
        'peak',
      );

      expect(near).toBe(true);
      // Hà Nội cách TP.HCM hàng nghìn km
      expect(far).toBe(false);
    });

    // Loại oan tin không có toạ độ là mất tin của người đăng
    it('AC-COMMUTE-006: phòng không có toạ độ thì KHÔNG bị loại', () => {
      expect(withinCommute({ lat: null, lng: null }, quan7, 10, 'peak')).toBe(
        true,
      );
    });
  });

  describe('toCoord', () => {
    it('chuyển Decimal sang number', () => {
      expect(
        toCoord({
          lat: new Prisma.Decimal('10.7769'),
          lng: new Prisma.Decimal('106.7009'),
        }),
      ).toEqual({ lat: 10.7769, lng: 106.7009 });
    });

    it('giữ null', () => {
      expect(toCoord({ lat: null, lng: null })).toEqual({
        lat: null,
        lng: null,
      });
    });

    it('nhận cả number', () => {
      expect(toCoord({ lat: 10.5, lng: 106.5 })).toEqual({
        lat: 10.5,
        lng: 106.5,
      });
    });
  });
});
