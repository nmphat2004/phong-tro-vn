import { BadRequestException } from '@nestjs/common';
import {
  ALLOWED_FILTER_KEYS,
  MAX_SAVED_SEARCHES,
  NOTIFY_COOLDOWN_MS,
  assertSearchName,
  buildNotificationContent,
  canNotifyNow,
  filtersToWhere,
  isUsefulFilter,
  sanitizeFilters,
  sameFiltiders,
} from './saved-search';

/**
 * FR-REC-008: lưu bộ lọc và cảnh báo phòng mới.
 *
 * Bài toán: người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng bị người
 * khác lấy trước — họ chỉ biết khi đã muộn.
 *
 * `BR-REC-003`: tối đa **một thông báo/ngày/bộ lọc**, gộp nhiều phòng.
 * `BR-REC-004`: chỉ báo tin **đã duyệt**.
 */
describe('saved-search (FR-REC-008)', () => {
  describe('sanitizeFilters', () => {
    it('AC-SEARCH-001: chỉ giữ trường trong danh sách trắng', () => {
      const result = sanitizeFilters({
        keyword: 'Quận 1',
        maxPrice: '4000000',
        // Trường lạ phải bị bỏ — JSONB không được là thùng rác
        hackAttempt: 'DROP TABLE',
        randomField: 123,
      });

      expect(result).toEqual({ keyword: 'Quận 1', maxPrice: '4000000' });
      expect(result).not.toHaveProperty('hackAttempt');
    });

    it('bỏ giá trị rỗng và mảng rỗng', () => {
      const result = sanitizeFilters({
        keyword: '',
        amenities: [],
        minPrice: null,
        maxPrice: '5000000',
      });

      expect(result).toEqual({ maxPrice: '5000000' });
    });

    it('giữ mảng có phần tử', () => {
      const result = sanitizeFilters({ amenities: ['a1', 'a2'] });

      expect(result).toEqual({ amenities: ['a1', 'a2'] });
    });

    it('danh sách trắng có đúng các trường tìm kiếm', () => {
      expect(ALLOWED_FILTER_KEYS).toContain('keyword');
      expect(ALLOWED_FILTER_KEYS).toContain('maxPrice');
      expect(ALLOWED_FILTER_KEYS).toContain('selectedDistrict');
      expect(ALLOWED_FILTER_KEYS).toContain('maxCommute');
    });
  });

  describe('isUsefulFilter', () => {
    // Bộ lọc rỗng khớp MỌI tin → cảnh báo sẽ bắn mọi ngày
    it('AC-SEARCH-002: bộ lọc rỗng là KHÔNG dùng được', () => {
      expect(isUsefulFilter({})).toBe(false);
    });

    it('có ít nhất một điều kiện là dùng được', () => {
      expect(isUsefulFilter({ keyword: 'Quận 1' })).toBe(true);
    });
  });

  describe('assertSearchName', () => {
    it('cắt khoảng trắng thừa', () => {
      expect(assertSearchName('  Phòng rẻ  ')).toBe('Phòng rẻ');
    });

    it('tên rỗng bị từ chối', () => {
      expect(() => assertSearchName('   ')).toThrow(BadRequestException);
    });

    it('tên quá dài bị từ chối', () => {
      expect(() => assertSearchName('a'.repeat(61))).toThrow(
        BadRequestException,
      );
    });
  });

  describe('canNotifyNow', () => {
    // REQ: BR-REC-003 (tối đa một thông báo/ngày)
    it('AC-SEARCH-003: chưa báo lần nào thì được báo', () => {
      expect(canNotifyNow(null)).toBe(true);
    });

    it('vừa báo xong thì KHÔNG báo nữa', () => {
      expect(canNotifyNow(new Date())).toBe(false);
    });

    it('báo cách đây 25 giờ thì được báo lại', () => {
      const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000);

      expect(canNotifyNow(yesterday)).toBe(true);
    });

    it('chờ đúng 24 giờ', () => {
      expect(NOTIFY_COOLDOWN_MS).toBe(24 * 60 * 60 * 1000);
      const justUnder = new Date(Date.now() - NOTIFY_COOLDOWN_MS + 60_000);
      expect(canNotifyNow(justUnder)).toBe(false);
    });
  });

  describe('buildNotificationContent', () => {
    // REQ: BR-REC-003 (GỘP nhiều phòng vào một thông báo)
    it('AC-SEARCH-004: nhiều phòng thì gộp vào MỘT câu, không bắn từng cái', () => {
      const message = buildNotificationContent('Phòng Quận 1', 3);

      expect(message.title).toContain('3 phòng');
      expect(message.title).toContain('Phòng Quận 1');
      expect(message.content).toContain('3 tin mới');
    });

    it('một phòng thì nói số ít', () => {
      const message = buildNotificationContent('Phòng rẻ', 1);

      expect(message.title).toContain('1 phòng');
      expect(message.content).toContain('Một tin mới');
    });
  });

  describe('filtersToWhere', () => {
    // REQ: BR-REC-004 (chỉ tin đã duyệt, không báo tin PENDING)
    it('AC-SEARCH-005: luôn chỉ lấy tin AVAILABLE và chưa xoá', () => {
      const where = filtersToWhere({ keyword: 'Quận 1' });

      expect(where.status).toBe('AVAILABLE');
      expect(where.deletedAt).toBeNull();
    });

    it('áp khoảng giá', () => {
      const where = filtersToWhere({
        minPrice: '2000000',
        maxPrice: '4000000',
      });

      expect(where.price).toEqual({ gte: '2000000', lte: '4000000' });
    });

    it('áp khoảng diện tích', () => {
      const where = filtersToWhere({ minArea: 20, maxArea: 40 });

      expect(where.area).toEqual({ gte: 20, lte: 40 });
    });

    it('áp điểm đánh giá tối thiểu', () => {
      const where = filtersToWhere({ minRating: 4 });

      expect(where.avgRating).toEqual({ gte: 4 });
    });

    it('áp loại phòng hợp lệ', () => {
      const where = filtersToWhere({ roomType: 'room' });

      expect(where.type).toBe('room');
    });

    // Loại phòng lạ không được làm sập job
    it('loại phòng không hợp lệ thì bỏ qua', () => {
      const where = filtersToWhere({ roomType: 'loai-la' });

      expect(where.type).toBeUndefined();
    });

    it('áp từ khoá vào địa chỉ, không phân biệt hoa thường', () => {
      const where = filtersToWhere({ keyword: 'Quận 1' });

      expect(where.address).toEqual({
        contains: 'Quận 1',
        mode: 'insensitive',
      });
    });

    it('áp tiện nghi', () => {
      const where = filtersToWhere({ amenities: ['a1'] });

      expect(where.amenities).toEqual({
        some: { amenityId: { in: ['a1'] } },
      });
    });

    it('bộ lọc rỗng vẫn chỉ lấy tin đã duyệt', () => {
      const where = filtersToWhere({});

      expect(where.status).toBe('AVAILABLE');
      expect(where.address).toBeUndefined();
    });
  });

  describe('sameFiltiders', () => {
    it('AC-SEARCH-006: cùng nội dung khác thứ tự khoá vẫn là trùng', () => {
      expect(
        sameFiltiders(
          { keyword: 'a', maxPrice: '1' },
          { maxPrice: '1', keyword: 'a' },
        ),
      ).toBe(true);
    });

    it('khác nội dung là không trùng', () => {
      expect(sameFiltiders({ keyword: 'a' }, { keyword: 'b' })).toBe(false);
    });
  });

  it('giới hạn 20 bộ lọc mỗi người', () => {
    expect(MAX_SAVED_SEARCHES).toBe(20);
  });
});
