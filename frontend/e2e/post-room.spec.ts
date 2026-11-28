import { expect, test, type Page } from '@playwright/test';

/**
 * WEB-003 — luồng 3: đăng tin ở `/post` (`SCR-ROOM-04`).
 *
 * Mức không cần backend: người chưa đăng nhập bị đẩy về trang chủ kèm thông
 * báo (chặn phía client bằng `can(user, room.create)`).
 * Mức có backend: đăng nhập bằng tài khoản chủ trọ rồi mở form, kiểm bước 1.
 *
 * Lưu ý: `Label` của form không có `htmlFor` nên `getByLabel` không khớp; dùng
 * `placeholder` là cách chọn ổn định với UI hiện tại.
 */
async function loginAsLandlord(page: Page, email: string, password: string) {
	await page.goto('/login');
	await page.getByPlaceholder('your@email.com').fill(email);
	await page.getByPlaceholder('*******').fill(password);
	await page.getByRole('button', { name: /^đăng nhập$/i }).click();
	await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

test.describe('đăng tin (SCR-ROOM-04)', () => {
	test('người chưa đăng nhập bị đẩy khỏi /post', async ({ page }) => {
		await page.goto('/post');

		// Trang tự chuyển về "/" (hoặc /login) khi không có năng lực đăng tin
		await expect(page).toHaveURL(/\/(login)?$|\/$/, { timeout: 15_000 });
	});

	test('chủ trọ mở được form và thấy bước 1', async ({ page }) => {
		const email = process.env.E2E_LANDLORD_EMAIL;
		const password = process.env.E2E_LANDLORD_PASSWORD;
		test.skip(
			!email || !password,
			'Cần E2E_LANDLORD_EMAIL và E2E_LANDLORD_PASSWORD cùng backend đang chạy'
		);

		await loginAsLandlord(page, email as string, password as string);
		await page.goto('/post');

		// "Thông tin cơ bản" xuất hiện ở cả nhãn bước 1 và tiêu đề form → lấy cái đầu
		await expect(page.getByText(/thông tin cơ bản/i).first()).toBeVisible({
			timeout: 20_000,
		});
		await expect(
			page.getByPlaceholder(/Ví dụ: Phòng trọ 25m²/i)
		).toBeVisible();
	});

	test('form bắt lỗi khi để trống rồi bấm tiếp tục', async ({ page }) => {
		const email = process.env.E2E_LANDLORD_EMAIL;
		const password = process.env.E2E_LANDLORD_PASSWORD;
		test.skip(
			!email || !password,
			'Cần E2E_LANDLORD_EMAIL và E2E_LANDLORD_PASSWORD cùng backend đang chạy'
		);

		await loginAsLandlord(page, email as string, password as string);
		await page.goto('/post');
		await page.getByRole('button', { name: /tiếp tục/i }).click();

		await expect(
			page.getByText(/tiêu đề phải từ|vui lòng nhập địa chỉ/i).first()
		).toBeVisible();
	});
});
