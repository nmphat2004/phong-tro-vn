import {
  DEFAULT_SCHOOL_RADIUS_M,
  SCHOOL_CACHE_DAYS,
  SCHOOL_SOURCE,
  WALK_SPEED_KMH,
  gridKeyFor,
  nearestSchools,
  toNearby,
} from './schools';

/**
 * FR-SEARCH-002: trường học gần đây.
 *
 * **Bài toán:** phụ huynh và sinh viên tìm theo **trường**, không theo quận.
 *
 * `BR-SEARCH-003`: dữ liệu từ OpenStreetMap, **ghi nguồn**; không tự thêm trường
 * do người dùng đề xuất — trường không tồn tại sẽ làm sai cả kết quả tìm lẫn chỉ
 * số "gần trường".
 */
describe('schools (FR-SEARCH-002)', () => {
  const origin = { lat: 10.7769, lng: 106.7009 }; // Quận 1, TP.HCM

  function school(overrides: Record<string, unknown> = {}) {
    return {
      osmId: 'node/1',
      name: 'Trường THPT Lê Quý Đôn',
      lat: 10.78,
      lng: 106.7,
      address: '110 Nguyễn Thị Minh Khai',
      ...overrides,
    };
  }

  describe('toNearby', () => {
    it('AC-SCHOOL-001: tính khoảng cách và phút đi bộ', () => {
      const result = toNearby(school(), origin);

      expect(result).not.toBeNull();
      expect(result!.distanceKm).toBeGreaterThan(0);
      expect(result!.walkMinutes).toBeGreaterThan(0);
    });

    // BR-SEARCH-001 áp dụng cho cả số phút đi bộ: đây là ước lượng chim bay
    it('ước lượng đi bộ theo tốc độ 5 km/h', () => {
      // Trường cách 1 km → 12 phút đi bộ
      const result = toNearby(school({ lat: 10.7869, lng: 106.7009 }), origin);

      expect(WALK_SPEED_KMH).toBe(5);
      expect(result!.walkMinutes).toBeGreaterThan(8);
      expect(result!.walkMinutes).toBeLessThan(20);
    });

    it('AC-SCHOOL-002: trường ngay cạnh vẫn ít nhất 1 phút', () => {
      const result = toNearby(
        school({ lat: origin.lat, lng: origin.lng }),
        origin,
      );

      expect(result!.distanceKm).toBe(0);
      expect(result!.walkMinutes).toBe(1);
    });

    // Không đoán toạ độ
    it('thiếu toạ độ gốc thì trả null', () => {
      expect(toNearby(school(), { lat: null, lng: null })).toBeNull();
    });

    it('giữ nguyên tên từ OpenStreetMap, không sửa (BR-SEARCH-003)', () => {
      const result = toNearby(school({ name: 'THCS Nguyễn Du' }), origin);

      expect(result!.name).toBe('THCS Nguyễn Du');
    });
  });

  describe('nearestSchools', () => {
    it('AC-SCHOOL-003: sắp theo khoảng cách, gần nhất trước', () => {
      const schools = [
        school({ osmId: 'node/far', lat: 10.85, lng: 106.75 }),
        school({ osmId: 'node/near', lat: 10.777, lng: 106.701 }),
        school({ osmId: 'node/mid', lat: 10.79, lng: 106.71 }),
      ];

      const result = nearestSchools(schools, origin);

      expect(result[0].osmId).toBe('node/near');
      expect(result[1].osmId).toBe('node/mid');
      expect(result[2].osmId).toBe('node/far');
    });

    it('cắt theo limit', () => {
      const schools = Array.from({ length: 20 }, (_, index) =>
        school({ osmId: `node/${index}` }),
      );

      expect(nearestSchools(schools, origin, 5)).toHaveLength(5);
    });

    it('danh sách rỗng thì trả mảng rỗng, không lỗi', () => {
      expect(nearestSchools([], origin)).toEqual([]);
    });

    it('bỏ trường không tính được khoảng cách, giữ trường tính được', () => {
      const result = nearestSchools([school()], { lat: null, lng: null });

      expect(result).toEqual([]);
    });
  });

  describe('gridKeyFor', () => {
    // Cache dùng chung cho vùng gần nhau thay vì gọi Overpass mỗi lần
    it('AC-SCHOOL-004: hai điểm gần nhau ra cùng ô lưới', () => {
      const a = gridKeyFor(10.7769, 106.7009);
      const b = gridKeyFor(10.7781, 106.7015);

      expect(a).toBe(b);
    });

    it('điểm cách xa ra ô lưới khác', () => {
      expect(gridKeyFor(10.7769, 106.7009)).not.toBe(gridKeyFor(10.85, 106.75));
    });

    it('ô lưới làm tròn 2 chữ số (~1 km)', () => {
      expect(gridKeyFor(10.7769, 106.7009)).toBe('10.78:106.70');
    });
  });

  describe('hằng số', () => {
    // REQ: BR-SEARCH-003 (ghi nguồn)
    it('nguồn là OpenStreetMap', () => {
      expect(SCHOOL_SOURCE).toBe('OpenStreetMap');
    });

    it('bán kính mặc định 2 km', () => {
      expect(DEFAULT_SCHOOL_RADIUS_M).toBe(2000);
    });

    it('cache sống 30 ngày — trường ít đổi', () => {
      expect(SCHOOL_CACHE_DAYS).toBe(30);
    });
  });
});
