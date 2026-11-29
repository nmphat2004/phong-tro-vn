import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  DEFAULT_SCHOOL_RADIUS_M,
  SCHOOL_CACHE_DAYS,
  SCHOOL_SOURCE,
  gridKeyFor,
  nearestSchools,
  type SchoolNearby,
} from './schools';

/** Một node trường trong response Overpass. */
interface OverpassNode {
  id: number;
  lat: number;
  lon: number;
  tags?: { name?: string; 'addr:street'?: string; 'addr:city'?: string };
}

/**
 * Trường học gần đây, có cache (`FR-SEARCH-002`).
 *
 * `BR-SEARCH-003`: dữ liệu từ **OpenStreetMap**, ghi nguồn trong response.
 * Không tự thêm trường do người dùng đề xuất.
 */
@Injectable()
export class SchoolsService {
  private readonly logger = new Logger(SchoolsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Lấy trường gần một toạ độ.
   *
   * Thứ tự: **cache → Overpass → rỗng**. Overpass là dịch vụ công cộng miễn phí
   * có giới hạn tần suất; gọi mỗi lần tìm kiếm sẽ bị chặn và chặn cả người dùng
   * khác. Cache hết hạn sau 30 ngày.
   */
  async getNearSchools(
    lat: number,
    lng: number,
    limit = 10,
  ): Promise<{
    schools: SchoolNearby[];
    source: string;
    fromCache: boolean;
  }> {
    const gridKey = gridKeyFor(lat, lng);
    const staleBefore = new Date(
      Date.now() - SCHOOL_CACHE_DAYS * 24 * 60 * 60 * 1000,
    );

    const cached = await this.prisma.poiSchool.findMany({
      where: { gridKey, fetchedAt: { gte: staleBefore } },
    });

    if (cached.length > 0) {
      return {
        schools: nearestSchools(cached, { lat, lng }, limit),
        source: SCHOOL_SOURCE,
        fromCache: true,
      };
    }

    const fetched = await this.fetchFromOverpass(lat, lng);

    // Ghi cache; lỗi ghi cache không được làm hỏng kết quả trả cho người dùng
    if (fetched.length > 0) {
      try {
        await this.prisma.poiSchool.createMany({
          data: fetched.map((school) => ({ ...school, gridKey })),
          skipDuplicates: true,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Ghi cache trường học lỗi: ${reason}`);
      }
    }

    return {
      schools: nearestSchools(fetched, { lat, lng }, limit),
      source: SCHOOL_SOURCE,
      fromCache: false,
    };
  }

  /**
   * Gọi Overpass lấy trường trong bán kính.
   *
   * Trả mảng rỗng khi lỗi — **không ném lên**: Overpass hay quá tải, và một khối
   * gợi ý trường không hiện được không đáng làm hỏng cả trang.
   */
  private async fetchFromOverpass(
    lat: number,
    lng: number,
  ): Promise<
    {
      osmId: string;
      name: string;
      lat: number;
      lng: number;
      address: string | null;
    }[]
  > {
    const query = `
      [out:json][timeout:15];
      node["amenity"="school"](around:${DEFAULT_SCHOOL_RADIUS_M},${lat},${lng});
      out body 50;
    `;

    try {
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(20_000),
      });

      if (!response.ok) {
        this.logger.warn(
          `Overpass trả ${response.status}, bỏ qua gợi ý trường`,
        );
        return [];
      }

      const body = (await response.json()) as { elements?: OverpassNode[] };

      return (body.elements ?? [])
        .filter((node) => node.tags?.name)
        .map((node) => ({
          osmId: `node/${node.id}`,
          // BR-SEARCH-003: tên lấy nguyên từ OpenStreetMap, không sửa
          name: node.tags!.name!,
          lat: node.lat,
          lng: node.lon,
          address:
            [node.tags?.['addr:street'], node.tags?.['addr:city']]
              .filter(Boolean)
              .join(', ') || null,
        }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Gọi Overpass lỗi: ${reason}`);
      return [];
    }
  }
}
