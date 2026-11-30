'use client';

// SCR:ROOM-02
// REQ: FR-ROOM-003, FR-REC-008 (lưu bộ lọc), FR-SEARCH-001 (thời gian đi làm),
// FR-SEARCH-002 (gần trường), WEB-002, WEB-008
import SeasonalWidget from '@/components/analytics/seasonal-widget';
import { RoomFilterExtras } from './_components/room-filter-extras';
import { RoomsResultList } from './_components/rooms-result-list';
import { useCompareSelection } from '@/hooks/use-compare-selection';
import { Button } from '@/components/ui/button';
import { getPriceBadges, getRooms } from '@/lib/api/room.api';
import { priceRanges } from '@/lib/catalog';
import { useAuthStore } from '@/stores/auth.store';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ChangeEvent,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { DistrictWardModal } from './_components/district-ward-modal';
import {
  areaRanges,
  normalizeRoomType,
  OpenFilter,
} from './_components/rooms-constants';
import { RoomsFilterBar } from './_components/rooms-filter-bar';

const RoomsContent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filterRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();

  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minArea, setMinArea] = useState(
    Number(searchParams.get('minArea')) || 0,
  );
  const [maxArea, setMaxArea] = useState(
    Number(searchParams.get('maxArea')) || 1000,
  );
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'newest');
  const [selectedDistrict, setSelectedDistrict] = useState(
    searchParams.get('district') || 'all',
  );
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    searchParams.get('amenities')?.split(',').filter(Boolean) || [],
  );
  const [selectedRoomType, setSelectedRoomType] = useState(
    normalizeRoomType(searchParams.get('roomType')),
  );
  const [minRating, setMinRating] = useState(searchParams.get('rating') || '');
  const [layout, setLayout] = useState<'grid' | 'list'>('list');
  const [page, setPage] = useState(1);
  const [selectedWard, setSelectedWard] = useState(
    searchParams.get('ward') || '',
  );
  const [districtModalOpen, setDistrictModalOpen] = useState(false);
  const [districtModalView, setDistrictModalView] = useState<
    'districts' | 'wards'
  >('districts');
  const [browsingDistrict, setBrowsingDistrict] = useState('');
  const [openFilter, setOpenFilter] = useState<OpenFilter>(null);
  // REQ: FR-SEARCH-002 — trường đến từ link `?nearSchoolId=` ở khối trường gần
  // (`NearbySchoolsBlock`). Đọc từ URL để link chia sẻ được và F5 không mất lọc.
  const [nearSchoolId, setNearSchoolId] = useState(
    searchParams.get('nearSchoolId') || '',
  );
  /**
   * Lọc theo thời gian đi làm (`FR-SEARCH-001`).
   *
   * `null` = không lọc. Backend đã có `maxCommute`/`workplaceLat`/`workplaceLng`
   * nhưng **web không có chỗ nào gửi** — nên tính năng chỉ tồn tại trong tài liệu.
   */
  const [commute, setCommute] = useState<{
    lat: number;
    lng: number;
    maxMinutes: number;
  } | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setOpenFilter(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleFilter = (filter: OpenFilter) => {
    setOpenFilter((prev) => (prev === filter ? null : filter));
  };

  const activePriceLabel = (() => {
    const r = priceRanges.find((p) => p.min === minPrice && p.max === maxPrice);
    return r && r.label !== 'Tất cả' ? r.label : '';
  })();

  const activeAreaLabel = (() => {
    const r = areaRanges.find((a) => a.min === minArea && a.max === maxArea);
    return r ? r.label : '';
  })();

  const hasActiveFilters =
    !!selectedRoomType ||
    !!(minPrice || maxPrice) ||
    minArea !== 0 ||
    maxArea !== 1000 ||
    selectedDistrict !== 'all' ||
    !!selectedWard ||
    selectedAmenities.length > 0;

  const updateUrl = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value) params.set(key, value);
        else params.delete(key);
      });
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname],
  );

  const handlePriceRangeSelect = (range: (typeof priceRanges)[number]) => {
    setMinPrice(range.min);
    setMaxPrice(range.max);
    setPage(1);
    updateUrl({ minPrice: range.min, maxPrice: range.max });
  };

  const handleRoomTypeSelect = (type: string) => {
    const next = selectedRoomType === type ? '' : type;
    setSelectedRoomType(next);
    setPage(1);
    updateUrl({ roomType: next });
  };

  const handleAreaSelect = (range: { min: number; max: number }) => {
    if (minArea === range.min && maxArea === range.max) {
      setMinArea(0);
      setMaxArea(1000);
      updateUrl({ minArea: '', maxArea: '' });
    } else {
      setMinArea(range.min);
      setMaxArea(range.max);
      updateUrl({ minArea: String(range.min), maxArea: String(range.max) });
    }
    setPage(1);
  };

  const handleDistrictSelect = (districtName: string) => {
    const next = selectedDistrict === districtName ? 'all' : districtName;
    setSelectedDistrict(next);
    setSelectedWard('');
    setPage(1);
    updateUrl({ district: next === 'all' ? '' : next, ward: '' });
  };

  const handleWardSelect = (wardName: string) => {
    const next = selectedWard === wardName ? '' : wardName;
    setSelectedWard(next);
    setPage(1);
    updateUrl({ ward: next });
  };

  const handleSortBy = (e: ChangeEvent<HTMLSelectElement>) => {
    const newValue = e.target.value;
    setSortBy(newValue);
    updateUrl({ sortBy: newValue });
  };

  const toggleAmenity = (amenity: string) => {
    const next = selectedAmenities.includes(amenity)
      ? selectedAmenities.filter((a) => a !== amenity)
      : [...selectedAmenities, amenity];
    setSelectedAmenities(next);
    updateUrl({ amenities: next.length > 0 ? next.join(',') : '' });
  };

  const handleReset = () => {
    setKeyword('');
    setMinPrice('');
    setMaxPrice('');
    setMinArea(0);
    setMaxArea(1000);
    setSelectedDistrict('all');
    setSelectedWard('');
    setSelectedAmenities([]);
    setSelectedRoomType('');
    setMinRating('');
    setPage(1);
    setOpenFilter(null);
    router.push(pathname, { scroll: false });
  };

  // Bộ lọc đang áp dụng, gửi nguyên trạng khi lưu tìm kiếm (`FR-REC-008`).
  // Chỉ chứa bộ lọc — không chứa `page`/`layout` vì đó không phải tiêu chí tìm.
  const currentFilters = {
    keyword: keyword || undefined,
    minPrice: minPrice || undefined,
    maxPrice: maxPrice || undefined,
    minArea: minArea || undefined,
    maxArea: maxArea === 1000 ? undefined : maxArea,
    minRating: minRating || undefined,
    district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
    ward: selectedWard || undefined,
    amenities: selectedAmenities.length > 0 ? selectedAmenities : undefined,
    roomType: selectedRoomType || undefined,
    sortBy,
  };

  const { data, isLoading } = useQuery({
    queryKey: [
      'rooms',
      keyword,
      minPrice,
      maxPrice,
      sortBy,
      selectedDistrict,
      selectedWard,
      selectedAmenities,
      selectedRoomType,
      minRating,
      minArea,
      maxArea,
      page,
      nearSchoolId,
      commute,
    ],
    queryFn: () =>
      getRooms({
        keyword: keyword || undefined,
        // Tiền lọc gửi lên dạng chuỗi thập phân (BR-MONEY-002, ENG-004)
        minPrice: minPrice ? `${minPrice}.00` : undefined,
        maxPrice: maxPrice ? `${maxPrice}.00` : undefined,
        minRating: minRating ? Number(minRating) : undefined,
        // REQ: FR-SEARCH-002 (lọc danh sách tin theo trường)
        nearSchoolId: nearSchoolId || undefined,
        selectedDistrict: selectedWard
          ? `${selectedWard}, ${selectedDistrict}`
          : selectedDistrict !== 'all'
            ? selectedDistrict
            : undefined,
        amenities:
          selectedAmenities.length > 0
            ? selectedAmenities.join(',')
            : undefined,
        roomType: selectedRoomType || undefined,
        minArea: minArea ? Number(minArea) : undefined,
        maxArea: maxArea === 1000 ? undefined : Number(maxArea),
        sortBy,
        page,
        limit: 12,
        // REQ: FR-SEARCH-001 (lọc theo thời gian đi làm tới nơi làm)
        ...(commute
          ? {
              workplaceLat: commute.lat,
              workplaceLng: commute.lng,
              maxCommute: commute.maxMinutes,
            }
          : {}),
      }),
  });

  /**
   * Huy hiệu giá cho cả trang (`FR-PRICE-004`, `ENG-026`).
   *
   * **Một** request cho mọi thẻ đang hiện, không gọi trong từng `RoomCard`: mỗi
   * thẻ một request là 12 request cho một màn.
   */
  const roomIdsForBadges = (data?.data ?? []).map((room) => room.id);
  const { data: priceBadges } = useQuery({
    queryKey: ['price-badges', roomIdsForBadges],
    queryFn: () => getPriceBadges(roomIdsForBadges),
    enabled: roomIdsForBadges.length > 0,
    retry: false,
    staleTime: 10 * 60 * 1000,
    // `Map` để thẻ tra O(1) thay vì `find` cho mỗi thẻ
    select: (badges) => new Map(badges.map((badge) => [badge.roomId, badge])),
  });

  /**
   * Chọn phòng để so sánh (`FR-REC-009`, `ENG-034`).
   *
   * Trước đây `/compare` đã có nhưng **không có đường nào để chọn phòng** — người
   * dùng phải tự gõ `?ids=` trên địa chỉ. Lựa chọn giữ ở `localStorage` để đi xem
   * chi tiết rồi quay lại vẫn còn.
   */
  const compareSelection = useCompareSelection();

  /**
   * Trường đã chọn để lọc (`ENG-033`).
   *
   * Giữ cả `{osmId, name}` chứ không chỉ `osmId`: muốn hiện "Gần trường: X" và
   * nút bỏ lọc thì phải có tên. `osmId` một mình không đọc được với người dùng.
   */
  const [selectedSchool, setSelectedSchool] = useState<{
    osmId: string;
    name: string;
  } | null>(nearSchoolId ? { osmId: nearSchoolId, name: '' } : null);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6">
        <RoomsFilterBar
          filterRef={filterRef}
          openFilter={openFilter}
          selectedRoomType={selectedRoomType}
          minPrice={minPrice}
          maxPrice={maxPrice}
          minArea={minArea}
          maxArea={maxArea}
          selectedDistrict={selectedDistrict}
          selectedWard={selectedWard}
          selectedAmenities={selectedAmenities}
          sortBy={sortBy}
          layout={layout}
          hasActiveFilters={hasActiveFilters}
          activePriceLabel={activePriceLabel}
          activeAreaLabel={activeAreaLabel}
          onToggleFilter={toggleFilter}
          onOpenDistrictModal={() => {
            setDistrictModalOpen(true);
            setDistrictModalView('districts');
          }}
          onReset={handleReset}
          onSortBy={handleSortBy}
          onLayoutChange={setLayout}
          onSelectRoomType={handleRoomTypeSelect}
          onSelectPriceRange={handlePriceRangeSelect}
          onSelectArea={handleAreaSelect}
          onClearArea={() => {
            setMinArea(0);
            setMaxArea(1000);
            setPage(1);
            updateUrl({ minArea: '', maxArea: '' });
          }}
          onClearDistrict={() => {
            handleDistrictSelect('all');
            setSelectedWard('');
            updateUrl({ ward: '' });
          }}
          onClearWard={() => {
            setSelectedWard('');
            updateUrl({ ward: '' });
          }}
          onToggleAmenity={toggleAmenity}
        />

        {/* REQ: FR-REC-008, FR-SEARCH-001, FR-SEARCH-002/ENG-033 — ba khối lọc
            bổ sung, tách ra `_components/` khi trang vượt trần 500 dòng (`WEB-002`) */}
        <RoomFilterExtras
          filters={currentFilters}
          canSaveSearch={Boolean(user)}
          commute={commute}
          onCommuteChange={(next) => {
            setCommute(next);
            setPage(1);
          }}
          selectedSchool={selectedSchool}
          onSchoolChange={(school) => {
            setSelectedSchool(school);
            setNearSchoolId(school?.osmId ?? '');
            updateUrl({ nearSchoolId: school?.osmId ?? '' });
            setPage(1);
          }}
        />

      {/* REQ: FR-SEARCH-002 — lọc theo trường, đến từ link ở khối trường gần */}
      {nearSchoolId && !selectedSchool && (
        <div className='mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2'>
          <span className='text-sm'>Đang lọc phòng gần trường đã chọn</span>
          <Button
            size='sm'
            variant='ghost'
            className='h-7 px-2 text-xs'
            onClick={() => {
              setNearSchoolId('');
              updateUrl({ nearSchoolId: '' });
              setPage(1);
            }}>
            Bỏ lọc trường
          </Button>
        </div>
      )}

        {!isLoading && data && (
          <p className="mb-4 text-sm text-muted-foreground">
            Tìm thấy{' '}
            <span className="font-semibold text-foreground">
              {data.meta.total}
            </span>{' '}
            phòng
          </p>
        )}

        {isLoading ? (
          <RoomsResultList rooms={[]} isLoading layout={layout} />
        ) : (
          <RoomsResultList
            rooms={data?.data ?? []}
            isLoading={false}
            layout={layout}
            priceBadges={priceBadges}
            compare={compareSelection}
          />
        )}

        <div className="mt-8">
          <SeasonalWidget />
        </div>

        {data && data?.meta.totalPages > 1 && (
          <div className="mt-8 flex justify-center gap-2">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage((prev) => prev - 1)}
            >
              Trước
            </Button>
            <span className="flex items-center px-4 text-sm text-gray-600">
              Trang {page} / {data?.meta.totalPages}
            </span>
            <Button
              variant="outline"
              disabled={page === data?.meta.totalPages}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Tiếp
            </Button>
          </div>
        )}

        <DistrictWardModal
          open={districtModalOpen}
          view={districtModalView}
          browsingDistrict={browsingDistrict}
          selectedDistrict={selectedDistrict}
          selectedWard={selectedWard}
          onClose={() => setDistrictModalOpen(false)}
          onBackToDistricts={() => setDistrictModalView('districts')}
          onSelectAllDistricts={() => {
            handleDistrictSelect('all');
            setDistrictModalOpen(false);
          }}
          onPickDistrict={(name) => {
            handleDistrictSelect(name);
            setBrowsingDistrict(name);
            setDistrictModalView('wards');
          }}
          onClearWard={() => {
            setSelectedWard('');
            updateUrl({ ward: '' });
            setDistrictModalOpen(false);
          }}
          onSelectWard={(name) => {
            handleWardSelect(name);
            setDistrictModalOpen(false);
          }}
        />
      </div>
    </div>
  );
};

export default function RoomsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
        </div>
      }
    >
      <RoomsContent />
    </Suspense>
  );
}
