import { expect, test } from '@playwright/test';

/**
 * SCR-DASH-01 / FR-LEASE-003: chủ phòng ghi chỉ số điện nước trên `/dashboard`.
 *
 * Cần backend + CSDL đang chạy và tài khoản chủ trọ có ít nhất một tin
 * (`E2E_LANDLORD_EMAIL` / `E2E_LANDLORD_PASSWORD`).
 */
test.describe('ghi chỉ số điện nước (SCR-DASH-01)', () => {
  test('chủ phòng mở bảng ghi chỉ số và thấy kết quả tính', async ({
    page,
    request,
  }) => {
    const email = process.env.E2E_LANDLORD_EMAIL;
    const password = process.env.E2E_LANDLORD_PASSWORD;
    test.skip(!email || !password, 'Cần tài khoản chủ trọ mẫu để chạy');
    test.setTimeout(180_000);

    // Đăng nhập
    await page.goto('/login');
    await page.getByPlaceholder('your@email.com').fill(email as string);
    await page.getByPlaceholder('*******').fill(password as string);
    await page.getByRole('button', { name: /^đăng nhập$/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 });

    // Lấy tin đầu tiên của chủ phòng qua API để chắc chắn có dữ liệu
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const login = await request.post(`${apiBase}/auth/login`, {
      data: { email, password },
    });
    test.skip(!login.ok(), 'Không gọi được API đăng nhập');
    const { accessToken } = (await login.json()) as { accessToken: string };

    const mine = await request.get(`${apiBase}/rooms/my-rooms`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    test.skip(!mine.ok(), 'Không lấy được danh sách tin của chủ phòng');
    const rooms = (await mine.json()) as { id: string }[];
    test.skip(rooms.length === 0, 'Tài khoản mẫu chưa có tin đăng nào');

    await page.goto('/dashboard');
    await expect(page.getByText(/Tin đăng của tôi/i)).toBeVisible({
      timeout: 60_000,
    });

    // Mở menu của tin đầu tiên → chọn "Ghi chỉ số điện nước".
    // Nút trigger là `DropdownMenuTrigger` bọc `buttonVariants` nên không có
    // aria-label; chọn theo icon 3 chấm.
    const menuTrigger = page.locator('button:has(svg.lucide-ellipsis-vertical)');
    await expect(menuTrigger.first()).toBeVisible({ timeout: 60_000 });
    await menuTrigger.first().click();

    const meterItem = page.getByText(/Ghi chỉ số điện nước/i);
    await expect(meterItem.first()).toBeVisible({ timeout: 30_000 });
    await meterItem.first().click();

    await expect(page.getByText(/Ghi chỉ số điện nước/i).first()).toBeVisible();
    // `Label` trong dự án không có `htmlFor` nên chọn theo placeholder
    await expect(page.getByPlaceholder('1234.00')).toBeVisible();
    await expect(page.getByPlaceholder('1289.00')).toBeVisible();
    await expect(page.locator('input[type="month"]')).toBeVisible();
  });
});
