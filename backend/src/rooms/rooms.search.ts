import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_ROOM_IMAGES } from './rooms.image-select';
import { SearchRoomDto } from './dto/room.dto';
import { getDistrictSearchTerms } from './rooms.district-map';
import { estimateCommute, withinCommute } from '../analytics/commute';
import {
  isNearSchool,
  resolveRadius,
  resolveSchool,
  schoolDistanceKm,
  type SchoolPoint,
} from './rooms.school-filter';

/**
 * Tìm kiếm và lọc phòng đang hiện (ENG-001).
 *
 * REQ: BR-ROOM-001 (chỉ trả phòng AVAILABLE), BR-ROOM-006 (lọc giá/diện tích)
 */
export async function searchRooms(prisma: PrismaService, dto: SearchRoomDto) {
  /**
   * `PIT-108`/`ENG-011`: **mặc định chỉ khai ở DTO**, không khai lại ở đây.
   *
   * Trước đây cả `SearchRoomDto` và hàm này đều đặt `page = 1`, `limit = 10`,
   * `sortBy = 'newest'`. Hệ quả: sửa mặc định ở DTO **không có tác dụng** — một
   * cái bẫy im lặng, vì cả hai chỗ đều ra cùng một số nên không ai thấy sai.
   *
   * `??` vẫn giữ làm lưới an toàn cho đường gọi trực tiếp service (job, test)
   * không qua `ValidationPipe`; nhưng đó là giá trị dự phòng, không phải mặc định
   * thứ hai của nghiệp vụ.
   */
  const {
    keyword,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    minRating,
    selectedDistrict,
    amenities,
    roomType,
  } = dto;

  const page = dto.page ?? 1;
  const limit = dto.limit ?? 10;
  const sortBy = dto.sortBy ?? 'newest';

  const buildSearchCondition = (term: string) => {
    const lower = term.toLowerCase();
    if (lower === 'phú thọ') {
      return {
        AND: [
          { address: { contains: 'Phú Thọ', mode: 'insensitive' } },
          {
            NOT: {
              address: { contains: 'Phú Thọ Hòa', mode: 'insensitive' },
            },
          },
          {
            NOT: {
              address: { contains: 'Phú Thọ Hoà', mode: 'insensitive' },
            },
          },
        ],
      };
    }
    if (lower === 'an phú' || lower === 'an phu') {
      return {
        AND: [
          { address: { contains: 'An Phú', mode: 'insensitive' } },
          {
            NOT: {
              address: { contains: 'An Phú Đông', mode: 'insensitive' },
            },
          },
          {
            NOT: { address: { contains: 'An Phú Tây', mode: 'insensitive' } },
          },
        ],
      };
    }
    if (lower === 'bình hưng' || lower === 'binh hung') {
      return {
        AND: [
          { address: { contains: 'Bình Hưng', mode: 'insensitive' } },
          {
            NOT: {
              address: { contains: 'Bình Hưng Hòa', mode: 'insensitive' },
            },
          },
          {
            NOT: {
              address: { contains: 'Bình Hưng Hoà', mode: 'insensitive' },
            },
          },
        ],
      };
    }
    if (lower === 'phú mỹ' || lower === 'phu my') {
      return {
        AND: [
          { address: { contains: 'Phú Mỹ', mode: 'insensitive' } },
          {
            NOT: {
              address: { contains: 'Phú Mỹ Hưng', mode: 'insensitive' },
            },
          },
        ],
      };
    }
    return {
      address: { contains: term, mode: 'insensitive' },
    };
  };

  const andConditions: any[] = [];
  if (selectedDistrict && selectedDistrict !== 'all') {
    andConditions.push({
      OR: getDistrictSearchTerms(selectedDistrict).map((term) =>
        buildSearchCondition(term),
      ),
    });
  }
  if (keyword) {
    andConditions.push({
      OR: [
        { title: { contains: keyword, mode: 'insensitive' } },
        { description: { contains: keyword, mode: 'insensitive' } },
        ...getDistrictSearchTerms(keyword).map((term) =>
          buildSearchCondition(term),
        ),
      ],
    });
  }
  if (amenities?.length) {
    andConditions.push(
      ...amenities.map((value) => ({
        amenities: {
          some: {
            amenity: { value: { equals: value, mode: 'insensitive' } },
          },
        },
      })),
    );
  }

  const where: any = {
    status: 'AVAILABLE',
    // API-007: phòng đã xoá mềm không xuất hiện ở tìm kiếm công khai
    deletedAt: null,
    ...(roomType && {
      type: roomType,
    }),
    ...(andConditions.length > 0 && { AND: andConditions }),
    ...(minPrice || maxPrice
      ? {
          price: {
            ...(minPrice && { gte: minPrice }),
            ...(maxPrice && { lte: maxPrice }),
          },
        }
      : {}),

    ...(minArea || maxArea
      ? {
          area: {
            ...(minArea && { gte: minArea }),
            ...(maxArea && { lte: maxArea }),
          },
        }
      : {}),
    ...(minRating && { avgRating: { gte: minRating } }),
  };

  const orderBy: any = {
    newest: { createdAt: 'desc' },
    price_asc: { price: 'asc' },
    price_desc: { price: 'desc' },
    rating: { avgRating: 'desc' },
  }[sortBy] ?? { createdAt: 'desc' };

  const skip = (page - 1) * limit;

  // REQ: FR-SEARCH-002 — đọc trường từ cache TRƯỚC khi truy vấn, để trường không
  // tồn tại thì trả 400 ngay chứ không lặng lẽ bỏ bộ lọc.
  const school: SchoolPoint | null = dto.nearSchoolId
    ? await resolveSchool(prisma, dto.nearSchoolId)
    : null;
  const schoolRadius = school ? resolveRadius(dto.schoolRadiusKm) : undefined;

  const [rooms, total] = await Promise.all([
    prisma.room.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        images: PUBLIC_ROOM_IMAGES,
        amenities: { include: { amenity: true } },
        owner: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
    }),
    prisma.room.count({ where }),
  ]);

  // REQ: FR-SEARCH-001, FR-SEARCH-002 — lọc theo thời gian đi làm và/hoặc gần
  // trường. Lọc SAU khi lấy trang vì cả hai tính trên toạ độ: ước lượng phút phụ
  // thuộc giờ cao điểm, khoảng cách dùng haversine — Prisma không có hàm khoảng
  // cách, và `$queryRaw` với công thức đó khó đọc khó test.
  // Đổi lại `meta.total` là của trang chưa lọc — các cờ `commuteFiltered`/
  // `schoolFiltered` cho web biết để không hiện "trang 3/12" sai.
  const workplaceLat = Number(dto.workplaceLat);
  const workplaceLng = Number(dto.workplaceLng);
  const hasCommuteFilter =
    Number.isFinite(workplaceLat) &&
    Number.isFinite(workplaceLng) &&
    Boolean(dto.maxCommute);

  if (!hasCommuteFilter && !school) {
    return {
      data: rooms,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  let filtered = rooms;

  if (school) {
    // `BR-SEARCH-004`: tin thiếu toạ độ bị loại — không được coi là "gần trường"
    filtered = filtered.filter((room) =>
      isNearSchool(room, school, schoolRadius as number),
    );
  }

  const workplace = { lat: workplaceLat, lng: workplaceLng };
  if (hasCommuteFilter) {
    filtered = filtered.filter((room) =>
      withinCommute(room, workplace, dto.maxCommute as number),
    );
  }

  return {
    data: filtered.map((room) => ({
      ...room,
      // Gắn thời gian đi làm cho từng tin để web hiện "≈ 22 phút"
      ...(hasCommuteFilter
        ? { commute: estimateCommute(room, workplace) }
        : {}),
      // Gắn khoảng cách tới trường để web hiện "cách ĐH Bách Khoa 1,2 km"
      ...(school
        ? {
            nearSchool: {
              osmId: school.osmId,
              name: school.name,
              distanceKm: schoolDistanceKm(room, school),
            },
          }
        : {}),
    })),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      /** `true` = `total` chưa tính bộ lọc đi làm; `data` đã lọc. */
      ...(hasCommuteFilter ? { commuteFiltered: true } : {}),
      /** `true` = `total` chưa tính bộ lọc gần trường; `data` đã lọc. */
      ...(school ? { schoolFiltered: true, schoolRadiusKm: schoolRadius } : {}),
      /** Số tin còn lại sau khi lọc trong trang hiện tại. */
      filteredCount: filtered.length,
      /**
       * Tên cũ của `filteredCount`, giữ để client đang đọc nó không vỡ.
       * Luồng `maxCommute` đã có trước khi thêm bộ lọc trường nên đổi tên không
       * báo trước là phá hợp đồng.
       */
      ...(hasCommuteFilter ? { commuteCount: filtered.length } : {}),
    },
  };
}
