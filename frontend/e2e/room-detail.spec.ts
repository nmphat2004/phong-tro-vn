import { expect, test } from '@playwright/test';

/**
 * WEB-002/FR-MONEY-001 — khối "Chi phí tháng đầu" trên trang chi tiết phòng.
 *
 * Cần backend + Postgres đang chạy. Lấy phòng thật từ API rồi mở trang chi tiết
 * để kiểm khối SCR-ROOM-08 hiển thị và tổng khớp phép cộng.
 */
test.describe('chi tiết phòng (SCR-ROOM-03/08)', () => {
  test('hiện khối tổng chi phí tháng đầu khớp phép cộng', async ({
    page,
    request,
  }) => {
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const list = await request.get(`${apiBase}/rooms?limit=1`);
    test.skip(!list.ok(), 'Cần backend đang chạy để lấy phòng thật');

    const body = (await list.json()) as {
      data: { id: string; price: string; electricityCost: string; waterCost: string; deposit: string }[];
    };
    const room = body.data[0];
    test.skip(!room, 'CSDL chưa có phòng nào');

    await page.goto(`/rooms/${room.id}`);

    // Tiêu đề phòng hiển thị
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });

    const block = page.getByText(/Chi phí tháng đầu \(ước tính\)/i);
    const hasElectricity = Number(room.electricityCost) > 0;
    const hasWater = Number(room.waterCost) > 0;

    if (hasElectricity || hasWater) {
      await expect(block).toBeVisible();

      // Tổng = thuê + điện + nước + cọc, làm tròn về đồng
      const expected =
        Math.round(Number(room.price)) +
        Math.round(Number(room.electricityCost)) +
        Math.round(Number(room.waterCost)) +
        Math.round(Number(room.deposit));
      const formatted = expected.toLocaleString('vi-VN');

      await expect(page.getByText(new RegExp(formatted.replace(/\./g, '\\.')))).toBeVisible();
    } else {
      test.skip(true, 'Phòng này không khai điện/nước nên khối tổng được ẩn theo thiết kế');
    }
  });
});
