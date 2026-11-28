import { expect, test } from '@playwright/test';

/**
 * SCR-DASH-01 / `FR-LEASE-001`: chủ phòng tạo hợp đồng từ form trong dashboard.
 *
 * Test tự dựng dữ liệu: chủ phòng + tin + người thuê đã nhắn tin (hợp đồng cần
 * người thuê đã liên hệ trước để có trong danh sách chọn).
 */
test.describe('tạo hợp đồng từ dashboard (SCR-DASH-01)', () => {
  test('chủ phòng mở form và tạo được hợp đồng', async ({ page, request }) => {
    test.setTimeout(240_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const stamp = Date.now();
    const password = 'matkhau123';
    const landlordEmail = `ui.leasecreate.${stamp}@example.com`;

    // 1) Chủ phòng + tin
    const landlord = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Chủ Trọ Tạo HĐ',
        email: landlordEmail,
        password,
        role: 'LANDLORD',
      },
    });
    test.skip(!landlord.ok(), 'Cần backend đang chạy');
    const landlordAuth = {
      Authorization: `Bearer ${((await landlord.json()) as { accessToken: string }).accessToken}`,
    };

    const room = await request.post(`${apiBase}/rooms`, {
      headers: landlordAuth,
      data: {
        title: 'Phòng kiểm tạo hợp đồng',
        type: 'room',
        address: '15 Pasteur, Quận 1, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng sạch sẽ thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 25,
        lat: 10.78,
        lng: 106.69,
      },
    });
    const roomBody = (await room.json()) as { id: string };

    // 2) Người thuê nhắn tin cho phòng (để xuất hiện trong danh sách chọn)
    const renter = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Người Thuê Tạo HĐ',
        email: `ui.leasecreate.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      },
    });
    const renterAuth = {
      Authorization: `Bearer ${((await renter.json()) as { accessToken: string }).accessToken}`,
    };
    await request.post(`${apiBase}/chat/conversations`, {
      headers: renterAuth,
      data: { roomId: roomBody.id, content: 'Phòng còn trống không ạ?' },
    });

    // 3) Đăng nhập bằng chủ phòng
    await page.goto('/login');
    await page.getByPlaceholder('your@email.com').fill(landlordEmail);
    await page.getByPlaceholder('*******').fill(password);
    await page.getByRole('button', { name: /^đăng nhập$/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 });

    // 4) Mở menu của tin → "Tạo hợp đồng thuê"
    await page.goto('/dashboard');
    await expect(page.getByText(/Tin đăng của tôi/i)).toBeVisible({
      timeout: 60_000,
    });

    const menuTrigger = page.locator('button:has(svg.lucide-ellipsis-vertical)');
    await expect(menuTrigger.first()).toBeVisible({ timeout: 60_000 });
    await menuTrigger.first().click();

    const menuItem = page.getByText(/Tạo hợp đồng thuê/i);
    await expect(menuItem.first()).toBeVisible({ timeout: 30_000 });
    await menuItem.first().click();

    // 5) Form hiện ra với người thuê đã nhắn tin trong danh sách chọn
    await expect(page.getByText(/Người thuê$/i).first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Tạo hợp đồng$/i })
    ).toBeVisible();

    // Chọn người thuê
    const select = page.locator('select').last();
    await select.selectOption({ index: 1 });

    // 6) Gửi và chuyển sang trang hợp đồng
    await page.getByRole('button', { name: /Tạo hợp đồng$/i }).click();
    await expect(page).toHaveURL(/\/lease\//, { timeout: 90_000 });
    await expect(
      page.getByRole('heading', { name: /hợp đồng thuê/i })
    ).toBeVisible({ timeout: 60_000 });
  });
});
