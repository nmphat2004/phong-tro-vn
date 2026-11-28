import { DISTRICT_MAP } from './rooms.district-names';
import { WARD_MAP } from './rooms.ward-names';

/**
 * Bản đồ địa danh Sài Gòn/Gia Định cũ và chuẩn hoá từ khoá tìm kiếm
 * theo quận/phường (ENG-001). Tách khỏi service để service còn ≤ 500 dòng.
 */

export function normalizeSearchQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/q\.?\s*(\d+)/g, 'quận $1')
    .replace(/q\.?\s*bình thạnh/g, 'quận bình thạnh')
    .replace(/q\.?\s*gò vấp/g, 'quận gò vấp')
    .replace(/q\.?\s*phú nhuận/g, 'quận phú nhuận')
    .replace(/q\.?\s*tân bình/g, 'quận tân bình')
    .replace(/q\.?\s*tân phú/g, 'quận tân phú')
    .replace(/q\.?\s*bình tân/g, 'quận bình tân')
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+bình\s+thạnh/g,
      'bình thạnh',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+gò\s+vấp/g,
      'gò vấp',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+phú\s+nhuận/g,
      'phú nhuận',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+tân\s+bình/g,
      'tân bình',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+tân\s+phú/g,
      'tân phú',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)quận\s+bình\s+tân/g,
      'bình tân',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)bình\s+thạnh/g,
      'quận bình thạnh',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)gò\s+vấp/g,
      'quận gò vấp',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)phú\s+nhuận/g,
      'quận phú nhuận',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)tân\s+bình/g,
      'quận tân bình',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)tân\s+phú/g,
      'quận tân phú',
    )
    .replace(
      /(?<!phường\s+|phuong\s+|xã\s+|xa\s+|thị\s+trấn\s+|thi\s+tran\s+)bình\s+tân/g,
      'quận bình tân',
    )
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getDistrictSearchTerms(districtOrKeyword: string): string[] {
  const normalized = normalizeSearchQuery(districtOrKeyword);
  const terms = [districtOrKeyword];

  // Phường mới sau sáp nhập: khớp thì kéo theo mọi tên phường cũ
  let wardMatched = false;
  for (const [key, wards] of Object.entries(WARD_MAP)) {
    if (normalized.includes(key)) {
      terms.push(...wards);
      wardMatched = true;
    }
  }

  const isWardSearch =
    wardMatched ||
    normalized.includes('phường') ||
    normalized.includes('phuong') ||
    normalized.includes('xã') ||
    normalized.includes('xa') ||
    normalized.includes('thị trấn') ||
    normalized.includes('thi tran');

  // Tìm theo phường thì không kéo thêm tên quận
  if (!isWardSearch) {
    for (const [key, wards] of Object.entries(DISTRICT_MAP)) {
      if (normalized.includes(key)) {
        terms.push(...wards);
      }
    }
  }

  return Array.from(new Set(terms));
}
