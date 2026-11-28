import { expect, test } from '@playwright/test';

/**
 * SCR-ROOM-08 — khối "Khi nhận phòng (ước tính)".
 *
 * `BR-MONEY-004`: tiền nước chỉ cộng vào tổng khi chủ phòng khai là **phí cố
 * định tháng** (`waterChargeType = PER_MONTH`). Nếu là đơn giá `đ/m³` thì phải
 * biết sản lượng mới quy ra tiền nên không cộng.
 *
 * Cần backend + CSDL đang chạy.
 */
test.describe('chi tiết phòng (SCR-ROOM-03/08)', () => {
  type ApiRoom = {
    id: string;
    price: string;
    electricityCost: string;
    waterCost: string;
    waterChargeType?: 'PER_M3' | 'PER_MONTH';
    deposit: string;
  };

  async function fetchRooms(request: {
    get: (url: string) => Promise<{ ok: () => boolean; json: () => Promise<unknown> }>;
  }): Promise<ApiRoom[]> {
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const list = await request.get(`${apiBase}/rooms?limit=100`);
    if (!list.ok()) return [];
    const body = (await list.json()) as { data: ApiRoom[] };
    return body.data ?? [];
  }

  test('tổng = thuê + cọc + nước khi nước là phí tháng', async ({
    page,
    request,
  }) => {
    // Trang chi tiết gọi nhiều API (reviews, analytics, geocode) nên chậm hơn
    // các màn khác; 30s mặc định không đủ khi dev server chưa warm cache.
    test.setTimeout(180_000);
    const rooms = await fetchRooms(request);
    test.skip(rooms.length === 0, 'Cần backend đang chạy để lấy phòng thật');

    const monthlyWater = rooms.find(
      (r) => r.waterChargeType === 'PER_MONTH' && Number(r.waterCost) > 0
    );
    const cubicWater = rooms.find(
      (r) => r.waterChargeType !== 'PER_MONTH' && Number(r.waterCost) > 0
    );
    test.skip(
      !monthlyWater && !cubicWater,
      'Dữ liệu chưa có phòng khai tiền nước'
    );

    // Trường hợp phí tháng: tiền nước nằm trong tổng
    if (monthlyWater) {
      await page.goto(`/rooms/${monthlyWater.id}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(/Khi nhận phòng/i)).toBeVisible({
        timeout: 60_000,
      });

      const expected =
        Math.round(Number(monthlyWater.price)) +
        Math.round(Number(monthlyWater.deposit)) +
        Math.round(Number(monthlyWater.waterCost));
      const formatted = expected.toLocaleString('vi-VN');

      await expect(
        page.getByText(new RegExp(formatted.replace(/\./g, '\\.')))
      ).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/^Tiền nước$/)).toBeVisible();
    }

    // Trường hợp đơn giá/m³: tiền nước KHÔNG nằm trong tổng
    if (cubicWater) {
      await page.goto(`/rooms/${cubicWater.id}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(/Khi nhận phòng/i)).toBeVisible({
        timeout: 60_000,
      });

      const withoutWater =
        Math.round(Number(cubicWater.price)) + Math.round(Number(cubicWater.deposit));
      const withWater = withoutWater + Math.round(Number(cubicWater.waterCost));

      // Không neo ^...$ vì text nằm trong span có khoảng trắng bao quanh
      const totals = page.locator('span.text-xl, span.font-extrabold');
      await expect(
        totals.filter({ hasText: withoutWater.toLocaleString('vi-VN') })
      ).toHaveCount(1, { timeout: 30_000 });

      // Nếu cộng cả đơn giá thì ra số khác — số đó không được là tổng
      if (withWater !== withoutWater) {
        await expect(
          totals.filter({ hasText: withWater.toLocaleString('vi-VN') })
        ).toHaveCount(0);
      }

      await expect(page.getByText('/m³').first()).toBeVisible();
    }
  });
});
