import { expect, test } from '@playwright/test';

/**
 * WEB-003 — luồng 2: tìm phòng trong `/rooms` (`SCR-ROOM-02`).
 *
 * Mức không cần backend: trang tải được, có thanh lọc, có ô tìm kiếm.
 * Mức có backend: gõ từ khoá và thấy danh sách hoặc trạng thái rỗng có nhãn
 * tiếng Việt (không phải màn trắng).
 */
test.describe('tìm phòng (SCR-ROOM-02)', () => {
	test('trang /rooms tải được và có bộ lọc', async ({ page }) => {
		await page.goto('/rooms');

		await expect(page.locator('body')).not.toBeEmpty();

		// Có ít nhất một ô nhập liệu hoặc nút lọc hiển thị
		const controls = page.locator('input, select, button');
		expect(await controls.count()).toBeGreaterThan(0);
	});

	test('lọc theo từ khoá không làm vỡ trang', async ({ page }) => {
		await page.goto('/rooms');

		const keyword = page.locator('input[type="text"], input[placeholder]').first();
		await keyword.fill('Quận 1');
		await keyword.press('Enter');

		// Trang vẫn ở /rooms và không có lỗi runtime hiện ra
		await expect(page).toHaveURL(/\/rooms/);
		await expect(page.getByText(/something went wrong|unhandled runtime error/i)).toHaveCount(0);
	});

	test('chuyển trang trong danh sách không lỗi', async ({ page }) => {
		await page.goto('/rooms');

		const next = page.getByRole('button', { name: /sau|tiếp|next/i }).first();
		if (await next.isVisible().catch(() => false)) {
			await next.click();
			await expect(page).toHaveURL(/\/rooms/);
		} else {
			test.skip(true, 'Chưa đủ dữ liệu để hiện nút chuyển trang (cần backend)');
		}
	});
});
