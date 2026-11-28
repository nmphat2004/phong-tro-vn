import { expect, test } from '@playwright/test';

/**
 * WEB-003 — luồng 1: đăng nhập (`SCR-AUTH-01`).
 *
 * Mức không cần backend: form hiện đúng, kiểm hợp lệ phía client chặn gửi,
 * link sang `/register` và `/forgot-password` hoạt động.
 * Mức có backend: đặt `E2E_EMAIL` + `E2E_PASSWORD` thì đăng nhập thật.
 *
 * Lưu ý: `Label` của form không có `htmlFor` nên `getByLabel` không khớp; dùng
 * `placeholder` là cách chọn ổn định với UI hiện tại.
 */
test.describe('đăng nhập (SCR-AUTH-01)', () => {
	test('hiện form và chặn gửi khi bỏ trống', async ({ page }) => {
		await page.goto('/login');

		await expect(page.getByText('Đăng nhập', { exact: true }).first()).toBeVisible();
		await expect(page.getByPlaceholder('your@email.com')).toBeVisible();

		await page.getByRole('button', { name: /^đăng nhập$/i }).click();

		await expect(page.getByText(/email không hợp lệ/i)).toBeVisible();
		await expect(page).toHaveURL(/\/login/);
	});

	test('đi được sang trang đăng ký và quên mật khẩu', async ({ page }) => {
		await page.goto('/login');

		await page.locator('a[href="/register"]').first().click();
		// Dev server (Turbopack) biên dịch route mới ở lần mở đầu nên chậm hơn
		// 30s mặc định.
		await expect(page).toHaveURL(/\/register/, { timeout: 60_000 });

		await page.goto('/login');
		await page.locator('a[href="/forgot-password"]').first().click();
		await expect(page).toHaveURL(/\/forgot-password/, { timeout: 60_000 });
	});

	test('đăng nhập thật khi có tài khoản mẫu', async ({ page }) => {
		const email = process.env.E2E_EMAIL;
		const password = process.env.E2E_PASSWORD;
		test.skip(
			!email || !password,
			'Cần E2E_EMAIL và E2E_PASSWORD cùng backend đang chạy để chạy luồng này'
		);

		await page.goto('/login');
		await page.getByPlaceholder('your@email.com').fill(email as string);
		await page.getByPlaceholder('*******').fill(password as string);
		await page.getByRole('button', { name: /^đăng nhập$/i }).click();

		await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
	});
});
