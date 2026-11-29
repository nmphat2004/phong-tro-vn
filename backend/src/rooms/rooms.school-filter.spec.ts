import { BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  DEFAULT_SCHOOL_RADIUS_KM,
  MAX_SCHOOL_RADIUS_KM,
  isNearSchool,
  resolveRadius,
  resolveSchool,
  schoolDistanceKm,
} from './rooms.school-filter';

/**
 * `FR-SEARCH-002` / `ENG-033` — lọc tin gần trường.
 *
 * Trước đây `GET /analytics/schools` đã trả trường gần một toạ độ, nhưng người
 * tìm phòng **không lọc được** danh sách tin theo trường: phải tự mở từng tin
 * xem có gần trường mình không.
 */
describe('rooms.school-filter (FR-SEARCH-002)', () => {
  /** Trường ở trung tâm TP.HCM (ĐH Bách Khoa). */
  const school = {
    osmId: 'node/1',
    name: 'Đại học Bách Khoa',
    lat: 10.7725,
    lng: 106.6578,
  };

  describe('resolveSchool', () => {
    it('trả toạ độ trường có trong cache', async () => {
      const prisma = {
        poiSchool: { findUnique: jest.fn().mockResolvedValue(school) },
      } as unknown as PrismaService;

      await expect(resolveSchool(prisma, 'node/1')).resolves.toEqual(school);
    });

    // Bỏ lọc mà không nói là cách tệ nhất để "không tìm thấy gì"
    it('AC-SCHOOL-001: trường không có trong cache trả 400 kèm cách sửa', async () => {
      const prisma = {
        poiSchool: { findUnique: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;

      await expect(resolveSchool(prisma, 'node/999')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('resolveRadius', () => {
    it('AC-SCHOOL-002: không chọn bán kính thì dùng mặc định 3 km', () => {
      expect(resolveRadius()).toBe(DEFAULT_SCHOOL_RADIUS_KM);
      expect(DEFAULT_SCHOOL_RADIUS_KM).toBe(3);
    });

    it('AC-SCHOOL-003: bán kính vượt trần bị kẹp về 20 km', () => {
      expect(resolveRadius(100)).toBe(MAX_SCHOOL_RADIUS_KM);
      expect(MAX_SCHOOL_RADIUS_KM).toBe(20);
    });

    it('bán kính âm hoặc không phải số thì dùng mặc định', () => {
      expect(resolveRadius(-5)).toBe(DEFAULT_SCHOOL_RADIUS_KM);
      expect(resolveRadius(Number.NaN)).toBe(DEFAULT_SCHOOL_RADIUS_KM);
    });

    it('bán kính hợp lệ được giữ nguyên', () => {
      expect(resolveRadius(5)).toBe(5);
    });
  });

  describe('schoolDistanceKm', () => {
    it('AC-SCHOOL-004: tính được khoảng cách thật giữa hai toạ độ', () => {
      // Cách trường khoảng 1 km
      const room = { lat: 10.7815, lng: 106.6608 };
      const km = schoolDistanceKm(room, school);

      expect(km).not.toBeNull();
      expect(km as number).toBeGreaterThan(0.5);
      expect(km as number).toBeLessThan(2);
    });

    // BR-SEARCH-004: tin thiếu toạ độ không được coi là "gần trường"
    it('AC-SCHOOL-005: tin thiếu toạ độ trả null, KHÔNG coi là đạt', () => {
      expect(schoolDistanceKm({ lat: null, lng: null }, school)).toBeNull();

      expect(isNearSchool({ lat: null, lng: null }, school, 3)).toBe(false);
    });
  });

  describe('isNearSchool', () => {
    it('AC-SCHOOL-006: phòng trong bán kính thì đạt', () => {
      const room = { lat: 10.7815, lng: 106.6608 };

      expect(isNearSchool(room, school, 3)).toBe(true);
    });

    it('AC-SCHOOL-007: phòng ở tỉnh khác thì không đạt', () => {
      // Hà Nội
      const room = { lat: 21.03, lng: 105.85 };

      expect(isNearSchool(room, school, 20)).toBe(false);
    });

    // Bán kính là ngưỡng thật: 0,4 km không đạt nếu bán kính 0,3 km
    it('AC-SCHOOL-008: bán kính nhỏ thì loại phòng ở xa hơn', () => {
      const room = { lat: 10.7815, lng: 106.6608 };

      expect(isNearSchool(room, school, 0.3)).toBe(false);
      expect(isNearSchool(room, school, 5)).toBe(true);
    });
  });
});
