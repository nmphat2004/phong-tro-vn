import { expect, test } from '@playwright/test';

/**
 * SCR-ROOM-09 / `FR-REC-009`: trang so sánh phòng.
 *
 * `BR-REC-005`: phòng đã ẩn/xoá **không** được so, và phải **báo rõ** phòng nào
 * không còn — lặng lẽ bỏ đi khiến người dùng tưởng lỗi giao diện.
 */
test.describe('so sánh phòng (SCR-ROOM-09)', () => {
  test('AC-COMPARE-006: so sánh được nhiều phòng, bảng có giá và tiện nghi', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';

    const list = await request.get(`${apiBase}/rooms?limit=2`);
    test.skip(!list.ok(), 'Cần backend đang chạy');

    const body = (await list.json()) as { data: { id: string }[] };
    test.skip(body.data.length < 2, 'Cần ít nhất 2 phòng để so sánh');

    const ids = body.data.map((room) => room.id).join(',');
    await page.goto(`/compare?ids=${ids}`);

    // Tiêu đề trang
    await expect(
      page.getByRole('heading', { name: /So sánh phòng/i })
    ).toBeVisible({ timeout: 60_000 });

    // Bảng có các dòng tiêu chí chính
    await expect(page.getByText(/Giá thuê/i).first()).toBeVisible();
    await expect(page.getByText(/Tiền cọc/i).first()).toBeVisible();
    await expect(page.getByText(/Diện tích/i).first()).toBeVisible();
    await expect(page.getByText(/Tiện nghi/i).first()).toBeVisible();

    // Mỗi phòng là một cột có link tới trang chi tiết
    const links = page.getByRole('link', { name: /.+/ });
    expect(await links.count()).toBeGreaterThanOrEqual(2);
  });

  // REQ: BR-REC-005 (báo rõ phòng không còn)
  test('AC-COMPARE-007: phòng không tồn tại được báo rõ, không lặng lẽ bỏ qua', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';

    const list = await request.get(`${apiBase}/rooms?limit=1`);
    test.skip(!list.ok(), 'Cần backend đang chạy');

    const body = (await list.json()) as { data: { id: string }[] };
    test.skip(body.data.length === 0, 'CSDL chưa có phòng nào');

    const realId = body.data[0].id;
    await page.goto(`/compare?ids=${realId},khong-ton-tai-123`);

    // Phòng thật vẫn hiện, và có cảnh báo về phòng không còn
    await expect(page.getByText(/Giá thuê/i).first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText(/không còn hiển thị/i)).toBeVisible();
    await expect(page.getByText(/khong-ton-tai-123/)).toBeVisible();
  });

  test('chưa chọn phòng nào thì hướng dẫn cách chọn', async ({ page }) => {
    await page.goto('/compare');

    await expect(page.getByText(/Chưa chọn phòng nào/i)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText(/tối đa 4 phòng/i)).toBeVisible();
  });
});
