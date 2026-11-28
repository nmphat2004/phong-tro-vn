import {
  getDistrictSearchTerms,
  normalizeSearchQuery,
} from './rooms.district-map';

/**
 * ENG-001: bảng địa danh được tách khỏi `rooms.service.ts`. Test giữ hành vi
 * tìm theo quận/phường, đặc biệt nhánh `isWardSearch` (dễ vỡ khi tách file).
 */
describe('rooms.district-map (ENG-001)', () => {
  describe('getDistrictSearchTerms', () => {
    // REQ: BR-ROOM-010 (tìm phòng theo khu vực)
    it('trả tên quận và phường cũ khi tìm theo quận', () => {
      const terms = getDistrictSearchTerms('quận 1');

      expect(terms).toContain('Quận 1');
      expect(terms).toContain('Bến Thành');
    });

    it('tìm theo phường thì không kéo theo tên quận', () => {
      const terms = getDistrictSearchTerms('phường bến thành');

      expect(terms).toContain('Bến Thành');
      expect(terms).not.toContain('Quận 1');
      expect(terms.some((term) => term.toLowerCase().startsWith('quận '))).toBe(
        false,
      );
    });
  });

  describe('normalizeSearchQuery', () => {
    it('đổi Q.1 thành quận 1', () => {
      expect(normalizeSearchQuery('Q.1')).toBe('quận 1');
    });

    it('gọn khoảng trắng thừa', () => {
      expect(normalizeSearchQuery('  Bình   Thạnh ')).toBe('quận bình thạnh');
    });
  });
});
