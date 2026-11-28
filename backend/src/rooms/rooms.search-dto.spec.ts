import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SearchRoomDto } from './dto/room.dto';

/**
 * ENG-011: DTO tìm kiếm phải chặn giá trị ngoài dải ở biên controller, và
 * mặc định chỉ đặt ở một chỗ (DTO), service tin DTO (`PIT-108`).
 */
describe('SearchRoomDto (ENG-011)', () => {
  async function errors(overrides: Record<string, unknown>) {
    const dto = plainToInstance(SearchRoomDto, overrides);
    const result = await validate(dto, { whitelist: true });
    return result.map((error) => error.property);
  }

  // REQ: BR-ROOM-011 (phân trang: limit 1–100, page ≥ 1)
  it('AC-SEARCH-001: từ chối limit vượt 100', async () => {
    expect(await errors({ limit: '500' })).toContain('limit');
  });

  it('từ chối limit bằng 0 và page bằng 0', async () => {
    const invalid = await errors({ limit: '0', page: '0' });

    expect(invalid).toEqual(expect.arrayContaining(['limit', 'page']));
  });

  it('từ chối page/limit không phải số nguyên', async () => {
    const invalid = await errors({ page: '1.5', limit: '2.7' });

    expect(invalid).toEqual(expect.arrayContaining(['page', 'limit']));
  });

  // REQ: BR-ROOM-011 (sortBy chỉ nhận bốn giá trị đã chốt)
  it('AC-SEARCH-002: từ chối sortBy lạ', async () => {
    expect(await errors({ sortBy: 'gia_tang_dan' })).toContain('sortBy');
  });

  it('nhận bốn giá trị sortBy hợp lệ', async () => {
    for (const value of ['newest', 'price_asc', 'price_desc', 'rating']) {
      expect(await errors({ sortBy: value })).toEqual([]);
    }
  });

  it('chuyển chuỗi query thành số cho page/limit/minArea/maxArea/minRating', () => {
    const dto = plainToInstance(SearchRoomDto, {
      page: '2',
      limit: '12',
      minArea: '10',
      maxArea: '50',
      minRating: '3',
    });

    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(12);
    expect(dto.minArea).toBe(10);
    expect(dto.maxArea).toBe(50);
    expect(dto.minRating).toBe(3);
  });

  it('mặc định page 1, limit 10, sortBy newest khi không gửi', async () => {
    const dto = plainToInstance(SearchRoomDto, {});

    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(10);
    expect(dto.sortBy).toBe('newest');
    expect(await errors({})).toEqual([]);
  });

  it('từ chối minRating ngoài dải 0–5', async () => {
    expect(await errors({ minRating: '9' })).toContain('minRating');
  });

  // REQ: BR-MONEY-002 (giá lọc đi bằng chuỗi thập phân)
  it('AC-SEARCH-003: từ chối minPrice dạng số thực', async () => {
    expect(await errors({ minPrice: 500000 })).toContain('minPrice');
    expect(await errors({ minPrice: '500000.00' })).toEqual([]);
  });
});
