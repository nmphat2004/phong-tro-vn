import { expect, test } from '@playwright/test';

/**
 * SCR-ROOM-03/08 — khối "Khi nhận phòng (ước tính)" trên trang chi tiết phòng.
 *
 * Cần backend + CSDL đang chạy. Lấy phòng thật từ API rồi kiểm tổng =
 * tiền thuê + tiền cọc, và kiểm khối **không** cộng đơn giá điện/nước vào tổng
 * (`BR-MONEY-005`: khác đơn vị thì không cộng).
 */
test.describe('chi tiết phòng (SCR-ROOM-03/08)', () => {
  test('tổng khi nhận phòng = tiền thuê + cọc, không gồm đơn giá điện nước', async ({
    page,
    request,
  }) => {
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const list = await request.get(`${apiBase}/rooms?limit=1`);
    test.skip(!list.ok(), 'Cần backend đang chạy để lấy phòng thật');

    const body = (await list.json()) as {
      data: {
        id: string;
        price: string;
        electricityCost: string;
        waterCost: string;
        deposit: string;
      }[];
    };
    const room = body.data[0];
    test.skip(!room, 'CSDL chưa có phòng nào');

    await page.goto(`/rooms/${room.id}`);
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });

    await expect(page.getByText(/Khi nhận phòng \(ước tính\)/i)).toBeVisible();
    await expect(page.getByText(/Tổng cộng/i)).toBeVisible();

    // Tổng = thuê + cọc (làm tròn về đồng), KHÔNG có điện/nước
    const expected =
      Math.round(Number(room.price)) + Math.round(Number(room.deposit));
    const formatted = expected.toLocaleString('vi-VN');
    await expect(
      page.getByText(new RegExp(formatted.replace(/\./g, '\\.')))
    ).toBeVisible();

    // Nếu cộng cả đơn giá điện/nước thì ra số khác — kiểm số đó KHÔNG xuất hiện
    const wrong =
      expected +
      Math.round(Number(room.electricityCost)) +
      Math.round(Number(room.waterCost));
    if (wrong !== expected) {
      const wrongFormatted = wrong.toLocaleString('vi-VN');
      await expect(
        page.getByText(new RegExp(`^${wrongFormatted.replace(/\./g, '\\.')} đ$`))
      ).toHaveCount(0);
    }

    // Đơn giá điện vẫn hiển thị kèm đơn vị (BR-MONEY-004)
    await expect(page.getByText(/\/kWh/).first()).toBeVisible();
  });
});
