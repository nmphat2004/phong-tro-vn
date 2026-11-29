import { PrismaService } from 'src/prisma/prisma.service';
import { PUBLIC_ROOM_IMAGES } from './rooms.image-select';
import { SearchRoomDto } from './dto/room.dto';
import { getDistrictSearchTerms } from './rooms.district-map';
import { estimateCommute, withinCommute } from '../analytics/commute';

/**
 * Tìm kiếm và lọc phòng đang hiện (ENG-001).
 *
 * REQ: BR-ROOM-001 (chỉ trả phòng AVAILABLE), BR-ROOM-006 (lọc giá/diện tích)
 */
export async function searchRooms(prisma: PrismaService, dto: SearchRoomDto) {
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
    page = 1,
    limit = 10,
    sortBy = 'newest',
  } = dto;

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

  // REQ: FR-SEARCH-001 — lọc theo thời gian đi làm. Lọc SAU khi lấy trang vì
  // ước lượng phút phụ thuộc giờ cao điểm, không diễn đạt được bằng SQL đơn
  // giản. Đổi lại `meta.total` là của trang chưa lọc — `commuteFiltered: true`
  // cho web biết để không hiện "trang 3/12" sai.
  const workplaceLat = Number(dto.workplaceLat);
  const workplaceLng = Number(dto.workplaceLng);
  const hasCommuteFilter =
    Number.isFinite(workplaceLat) &&
    Number.isFinite(workplaceLng) &&
    Boolean(dto.maxCommute);

  if (!hasCommuteFilter) {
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

  const workplace = { lat: workplaceLat, lng: workplaceLng };
  const filtered = rooms.filter((room) =>
    withinCommute(room, workplace, dto.maxCommute as number),
  );

  return {
    // Gắn thời gian đi làm cho từng tin để web hiện "≈ 22 phút"
    data: filtered.map((room) => ({
      ...room,
      commute: estimateCommute(room, workplace),
    })),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      /** `true` = `total` chưa tính bộ lọc đi làm; `data` đã lọc. */
      commuteFiltered: true,
      /** Số tin còn lại sau khi lọc trong trang hiện tại. */
      commuteCount: filtered.length,
    },
  };
}
