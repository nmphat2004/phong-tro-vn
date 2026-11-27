'use client';

import { Label } from '@/components/ui/label';
import { priceRanges } from '@/lib/catalog';
import {
  amenitiesList,
  areaRanges,
  OpenFilter,
  roomTypesList,
} from './rooms-constants';

interface RoomsFilterDropdownProps {
  openFilter: OpenFilter;
  selectedRoomType: string;
  minPrice: string;
  maxPrice: string;
  minArea: number;
  maxArea: number;
  selectedAmenities: string[];
  onSelectRoomType: (type: string) => void;
  onSelectPriceRange: (range: (typeof priceRanges)[number]) => void;
  onSelectArea: (range: { min: number; max: number }) => void;
  onToggleAmenity: (amenity: string) => void;
}

const chipClass = (active: boolean) =>
  `px-3.5 py-1.5 text-sm rounded-xl border transition-all duration-200 cursor-pointer ${
    active
      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
      : 'bg-background text-foreground border-border/80 hover:bg-secondary hover:text-foreground'
  }`;

export function RoomsFilterDropdown({
  openFilter,
  selectedRoomType,
  minPrice,
  maxPrice,
  minArea,
  maxArea,
  selectedAmenities,
  onSelectRoomType,
  onSelectPriceRange,
  onSelectArea,
  onToggleAmenity,
}: RoomsFilterDropdownProps) {
  if (!openFilter) return null;

  return (
    <div className="border-t border-border p-5">
      {openFilter === 'roomType' && (
        <div>
          <Label className="mb-3 block text-sm font-medium">
            Danh mục cho thuê
          </Label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {roomTypesList.map((type) => {
              const Icon = type.icon;
              const isActive = selectedRoomType === type.value;
              return (
                <button
                  key={type.value}
                  onClick={() => onSelectRoomType(type.value)}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-3 text-xs transition-all duration-200 ${
                    isActive
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-secondary'
                  }`}
                >
                  <Icon className="h-6 w-6" />
                  <span className="text-center leading-tight">{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {openFilter === 'price' && (
        <div>
          <Label className="mb-3 block text-sm font-medium">Khoảng giá</Label>
          <div className="flex flex-wrap gap-2">
            {priceRanges.map((range) => (
              <button
                key={range.label}
                onClick={() => onSelectPriceRange(range)}
                className={chipClass(
                  range.min === minPrice && range.max === maxPrice,
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {openFilter === 'area' && (
        <div>
          <Label className="mb-3 block text-sm font-medium">Diện tích</Label>
          <div className="flex flex-wrap gap-2">
            {areaRanges.map((range) => (
              <button
                key={range.label}
                onClick={() => onSelectArea(range)}
                className={chipClass(
                  minArea === range.min && maxArea === range.max,
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {openFilter === 'amenities' && (
        <div>
          <Label className="mb-3 block text-sm font-medium">
            Đặc điểm nổi bật
          </Label>
          <div className="flex flex-wrap gap-2">
            {amenitiesList.map((amenity) => (
              <button
                key={amenity.value}
                onClick={() => onToggleAmenity(amenity.value)}
                className={chipClass(selectedAmenities.includes(amenity.value))}
              >
                {amenity.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
