'use client';

import FilterChip from '@/components/room/filter-chip';
import { Button } from '@/components/ui/button';
import { priceRanges } from '@/lib/catalog';
import { ChevronDown, Grid, List } from 'lucide-react';
import type { ChangeEvent, RefObject } from 'react';
import {
  amenitiesList,
  getRoomTypeLabel,
  OpenFilter,
} from './rooms-constants';
import { RoomsFilterDropdown } from './rooms-filter-dropdown';

interface RoomsFilterBarProps {
  filterRef: RefObject<HTMLDivElement | null>;
  openFilter: OpenFilter;
  selectedRoomType: string;
  minPrice: string;
  maxPrice: string;
  minArea: number;
  maxArea: number;
  selectedDistrict: string;
  selectedWard: string;
  selectedAmenities: string[];
  sortBy: string;
  layout: 'grid' | 'list';
  hasActiveFilters: boolean;
  activePriceLabel: string;
  activeAreaLabel: string;
  onToggleFilter: (filter: OpenFilter) => void;
  onOpenDistrictModal: () => void;
  onReset: () => void;
  onSortBy: (e: ChangeEvent<HTMLSelectElement>) => void;
  onLayoutChange: (layout: 'grid' | 'list') => void;
  onSelectRoomType: (type: string) => void;
  onSelectPriceRange: (range: (typeof priceRanges)[number]) => void;
  onSelectArea: (range: { min: number; max: number }) => void;
  onClearArea: () => void;
  onClearDistrict: () => void;
  onClearWard: () => void;
  onToggleAmenity: (amenity: string) => void;
}

const filterBtnClass = (hasValue: boolean, isOpen: boolean) =>
  `inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
    hasValue
      ? 'border-primary bg-primary/8 text-primary shadow-xs'
      : 'border-border/80 hover:bg-secondary hover:text-foreground bg-background text-muted-foreground'
  } ${isOpen ? 'ring-2 ring-primary/20' : ''}`;

export function RoomsFilterBar({
  filterRef,
  openFilter,
  selectedRoomType,
  minPrice,
  maxPrice,
  minArea,
  maxArea,
  selectedDistrict,
  selectedWard,
  selectedAmenities,
  sortBy,
  layout,
  hasActiveFilters,
  activePriceLabel,
  activeAreaLabel,
  onToggleFilter,
  onOpenDistrictModal,
  onReset,
  onSortBy,
  onLayoutChange,
  onSelectRoomType,
  onSelectPriceRange,
  onSelectArea,
  onClearArea,
  onClearDistrict,
  onClearWard,
  onToggleAmenity,
}: RoomsFilterBarProps) {
  return (
    <div
      ref={filterRef}
      className="mb-6 rounded-2xl border border-border/50 bg-card shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2.5 p-4">
        <button
          onClick={() => onToggleFilter('roomType')}
          className={filterBtnClass(!!selectedRoomType, openFilter === 'roomType')}
        >
          {getRoomTypeLabel(selectedRoomType) || 'Danh mục'}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${openFilter === 'roomType' ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          onClick={() => onToggleFilter('price')}
          className={filterBtnClass(
            !!(minPrice || maxPrice),
            openFilter === 'price',
          )}
        >
          {activePriceLabel || 'Khoảng giá'}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${openFilter === 'price' ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          onClick={() => onToggleFilter('area')}
          className={filterBtnClass(
            minArea !== 0 || maxArea !== 1000,
            openFilter === 'area',
          )}
        >
          {activeAreaLabel || 'Diện tích'}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${openFilter === 'area' ? 'rotate-180' : ''}`}
          />
        </button>

        <button
          onClick={onOpenDistrictModal}
          className={filterBtnClass(selectedDistrict !== 'all', false)}
        >
          {selectedWard ||
            (selectedDistrict !== 'all' ? selectedDistrict : 'Quận/Huyện')}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>

        <button
          onClick={() => onToggleFilter('amenities')}
          className={filterBtnClass(
            selectedAmenities.length > 0,
            openFilter === 'amenities',
          )}
        >
          Đặc điểm nổi bật
          {selectedAmenities.length > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
              {selectedAmenities.length}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${openFilter === 'amenities' ? 'rotate-180' : ''}`}
          />
        </button>

        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="ml-2.5 cursor-pointer text-sm font-semibold text-muted-foreground transition-colors hover:text-destructive"
          >
            Đặt lại bộ lọc
          </button>
        )}

        <div className="flex w-full items-center justify-between gap-3 border-t border-border/30 pt-4 lg:ml-auto lg:w-auto lg:justify-end lg:border-t-0 lg:pt-0">
          <div className="relative flex-1 lg:flex-none">
            <select
              value={sortBy}
              onChange={onSortBy}
              className="w-full cursor-pointer appearance-none rounded-xl border border-border bg-background px-3.5 py-2.5 pr-8 text-sm font-medium transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá: Thấp → Cao</option>
              <option value="price_desc">Giá: Cao → Thấp</option>
              <option value="rating">Đánh giá cao nhất</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-xl border border-border/80 bg-background p-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onLayoutChange('list')}
              className={`cursor-pointer rounded-lg p-2 ${layout === 'list' ? 'bg-primary text-white hover:bg-primary/90' : 'text-muted-foreground hover:bg-secondary'}`}
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onLayoutChange('grid')}
              className={`cursor-pointer rounded-lg p-2 ${layout === 'grid' ? 'bg-primary text-white hover:bg-primary/90' : 'text-muted-foreground hover:bg-secondary'}`}
            >
              <Grid className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <RoomsFilterDropdown
        openFilter={openFilter}
        selectedRoomType={selectedRoomType}
        minPrice={minPrice}
        maxPrice={maxPrice}
        minArea={minArea}
        maxArea={maxArea}
        selectedAmenities={selectedAmenities}
        onSelectRoomType={onSelectRoomType}
        onSelectPriceRange={onSelectPriceRange}
        onSelectArea={onSelectArea}
        onToggleAmenity={onToggleAmenity}
      />

      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          <span className="mr-1 text-sm text-muted-foreground">Đang lọc:</span>
          {selectedRoomType && (
            <FilterChip
              label={getRoomTypeLabel(selectedRoomType)}
              active
              onRemove={() => onSelectRoomType(selectedRoomType)}
            />
          )}
          {activePriceLabel && (
            <FilterChip
              label={activePriceLabel}
              active
              onRemove={() => onSelectPriceRange(priceRanges[0])}
            />
          )}
          {activeAreaLabel && (
            <FilterChip
              label={activeAreaLabel}
              active
              onRemove={onClearArea}
            />
          )}
          {selectedDistrict !== 'all' && (
            <FilterChip
              label={selectedDistrict}
              active
              onRemove={onClearDistrict}
            />
          )}
          {selectedWard && (
            <FilterChip label={selectedWard} active onRemove={onClearWard} />
          )}
          {selectedAmenities.map((amenity) => (
            <FilterChip
              key={amenity}
              label={
                amenitiesList.find((a) => a.value === amenity)?.name || amenity
              }
              active
              onRemove={() => onToggleAmenity(amenity)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
