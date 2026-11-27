import { Building, Building2, Home, Hotel, School } from 'lucide-react';

export const roomTypesList = [
  { value: 'room', label: 'Phòng trọ', icon: Home },
  { value: 'house', label: 'Nhà riêng', icon: Hotel },
  { value: 'shared', label: 'Ký túc xá', icon: School },
  { value: 'apartment', label: 'Căn hộ chung cư', icon: Building2 },
  { value: 'mini', label: 'Căn hộ mini', icon: Building },
  { value: 'service', label: 'Căn hộ dịch vụ', icon: Building2 },
];

const labelToValueMap: Record<string, string> = {
  'phòng trọ': 'room',
  'nhà riêng': 'house',
  'nhà nguyên căn': 'house',
  'ký túc xá': 'shared',
  'căn hộ chung cư': 'apartment',
  'căn hộ mini': 'mini',
  'chung cư mini': 'mini',
  'căn hộ dịch vụ': 'service',
};

export const normalizeRoomType = (val: string | null): string => {
  if (!val) return '';
  const cleaned = val.replace(/\+/g, ' ').trim().toLowerCase();
  return labelToValueMap[cleaned] || val;
};

export const getRoomTypeLabel = (value: string) =>
  roomTypesList.find((t) => t.value === value)?.label || value;

export const amenitiesList = [
  { value: 'furnished', name: 'Đầy đủ nội thất' },
  { value: 'loft', name: 'Có gác' },
  { value: 'kitchen', name: 'Kệ bếp' },
  { value: 'ac', name: 'Có máy lạnh' },
  { value: 'washing', name: 'Có máy giặt' },
  { value: 'fridge', name: 'Có tủ lạnh' },
  { value: 'elevator', name: 'Có thang máy' },
  { value: 'no_shared', name: 'Không chung chủ' },
  { value: 'flexible_hours', name: 'Giờ giấc tự do' },
  { value: 'security', name: 'Có bảo vệ 24/24' },
  { value: 'parking', name: 'Có hầm để xe' },
];

export const areaRanges = [
  { label: 'Dưới 20m²', min: 0, max: 20 },
  { label: '20-30m²', min: 20, max: 30 },
  { label: '30-50m²', min: 30, max: 50 },
  { label: 'Trên 50m²', min: 50, max: 1000 },
];

export type OpenFilter =
  | 'roomType'
  | 'price'
  | 'area'
  | 'district'
  | 'amenities'
  | null;
