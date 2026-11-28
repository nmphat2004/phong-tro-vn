import { defineConfig, devices } from '@playwright/test';

/**
 * Cấu hình E2E cho web (WEB-003).
 *
 * Ba luồng đầu tiên ở `e2e/`: đăng nhập, tìm phòng trong `/rooms`, đăng tin ở
 * `/post`. Ba luồng này **cần backend + Postgres chạy**; luồng nào gọi API mà
 * không có backend sẽ bị đánh dấu `skipped` kèm lý do thay vì báo sai.
 */
export default defineConfig({
	testDir: './e2e',
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	workers: 1,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	timeout: 30_000,
	expect: { timeout: 7_000 },
	use: {
		baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
		locale: 'vi-VN',
		timezoneId: 'Asia/Ho_Chi_Minh',
	},
	projects: [
		{
			name: 'chromium',
			// Dùng Chrome cài sẵn trên máy (`channel: 'chrome'`) để không phải tải
			// thêm trình duyệt; đặt `PLAYWRIGHT_CHANNEL=` rỗng thì dùng bản tải về.
			use: {
				...devices['Desktop Chrome'],
				channel: process.env.PLAYWRIGHT_CHANNEL === '' ? undefined : 'chrome',
			},
		},
	],
	webServer: process.env.E2E_NO_SERVER
		? undefined
		: {
				command: 'npm run dev',
				url: 'http://127.0.0.1:3000',
				reuseExistingServer: true,
				timeout: 180_000,
			},
});
