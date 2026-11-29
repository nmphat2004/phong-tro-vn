import { expect, test } from '@playwright/test';

/**
 * SCR-LEASE-01 / `FR-LEASE-004`: phiếu sửa chữa trong trang hợp đồng.
 *
 * `BR-LEASE-012`: chỉ sự cố **URGENT** mới có hạn 24 giờ. `BR-LEASE-011`: mọi
 * đổi trạng thái có nhật ký. Chỉ người thuê mở phiếu; chỉ chủ đánh dấu đã sửa.
 */
test.describe('phiếu sửa chữa (SCR-LEASE-01)', () => {
  test('người thuê mở phiếu khẩn và thấy cảnh báo 24 giờ', async ({
    page,
    request,
  }) => {
    test.setTimeout(240_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const stamp = Date.now();
    const password = 'matkhau123';
    const renterEmail = `ui.ticket.renter.${stamp}@example.com`;

    // Dựng chủ phòng + tin + người thuê + hợp đồng
    const landlord = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Chủ Trọ Phiếu',
        email: `ui.ticket.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      },
    });
    test.skip(!landlord.ok(), 'Cần backend đang chạy');
    const landlordAuth = {
      Authorization: `Bearer ${((await landlord.json()) as { accessToken: string }).accessToken}`,
    };

    const renter = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Người Thuê Phiếu',
        email: renterEmail,
        password,
        role: 'RENTER',
      },
    });
    const renterBody = (await renter.json()) as { user: { id: string } };

    const room = await request.post(`${apiBase}/rooms`, {
      headers: landlordAuth,
      data: {
        title: 'Phòng kiểm phiếu sửa chữa',
        type: 'room',
        address: '66 Bà Huyện Thanh Quan, Quận 3, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm ổn định.',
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

    const lease = await request.post(`${apiBase}/lease`, {
      headers: landlordAuth,
      data: {
        roomId: roomBody.id,
        renterId: renterBody.user.id,
        startDate: '2026-12-01',
        months: 12,
      },
    });
    const leaseBody = (await lease.json()) as { id: string };

    // Đăng nhập bằng người thuê
    await page.goto('/login');
    await page.getByPlaceholder('your@email.com').fill(renterEmail);
    await page.getByPlaceholder('*******').fill(password);
    await page.getByRole('button', { name: /^đăng nhập$/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 });

    await page.goto(`/lease/${leaseBody.id}`);
    await expect(
      page.getByRole('heading', { name: /hợp đồng thuê/i })
    ).toBeVisible({ timeout: 60_000 });

    // Khối phiếu sửa chữa có, và người thuê thấy nút mở phiếu.
    // Dùng heading: chữ "Phiếu sửa chữa" còn xuất hiện ở nút và placeholder.
    await expect(
      page.getByRole('heading', { name: /Phiếu sửa chữa/i })
    ).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Chưa có phiếu sửa chữa nào/i)).toBeVisible();

    await page.getByRole('button', { name: /Mở phiếu sửa chữa/i }).click();

    // Chọn mức khẩn → phải hiện cảnh báo hạn 24 giờ (BR-LEASE-012)
    await page.locator('select').last().selectOption('URGENT');
    await expect(page.getByText(/phải phản hồi trong 24 giờ/i)).toBeVisible();

    // Điền và gửi
    await page.getByPlaceholder('Máy lạnh không lạnh').fill('Máy lạnh hỏng');
    await page
      .getByPlaceholder(/Máy chạy nhưng không ra hơi lạnh/i)
      .fill('Máy chạy nhưng không ra hơi lạnh từ hôm qua, phòng rất nóng.');

    await page.getByRole('button', { name: /Gửi phiếu/i }).click();

    // Phiếu hiện trong danh sách với trạng thái và nhãn khẩn
    await expect(page.getByText(/Máy lạnh hỏng/i)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText(/Chờ chủ phòng nhận/i)).toBeVisible();
    await expect(page.getByText(/Khẩn/i).first()).toBeVisible();
  });
});
