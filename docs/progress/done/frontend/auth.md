# Đã làm — frontend — auth

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Test E2E Playwright và script `typecheck` (DeepSeek Harness)

- Việc: thêm script `typecheck` (`tsc --noEmit`) và `test:e2e` (`playwright test`); cài `@playwright/test@1.56.1` (ghim chính xác); tạo `playwright.config.ts` (locale `vi-VN`, múi giờ `Asia/Ho_Chi_Minh`, tự dựng `npm run dev`, dùng Chrome cài sẵn qua `channel: 'chrome'`) và 3 tệp `e2e/`: `login.spec.ts`, `rooms-search.spec.ts`, `post-room.spec.ts`. Luồng cần backend tự `skip` kèm lý do thay vì báo sai, đọc tài khoản mẫu từ `E2E_EMAIL`/`E2E_PASSWORD`/`E2E_LANDLORD_*`.
- Mã: `WEB-003`; `SCR-AUTH-01`, `SCR-ROOM-02`, `SCR-ROOM-04`
- File: `frontend/package.json`, `frontend/playwright.config.ts`, `frontend/e2e/{login,rooms-search,post-room}.spec.ts`, `.gitignore`, `docs/tech-stack.md`
- Kiểm: `npm run typecheck` exit 0; `npx playwright test` **6 đạt / 3 skip / 0 hỏng, exit 0** (29,9 s) — ảnh chụp `/login` xác nhận trang hiển thị đúng
- Commit: chưa commit
- Còn lại: 3 test cần backend + Postgres + tài khoản mẫu (đăng nhập thật, mở form đăng tin, form bắt lỗi); CI chưa gọi `npm run test:e2e`

### Kiểm quyền bằng `can()` theo năng lực (DeepSeek Harness)

- Việc: tạo `src/lib/auth/capabilities.ts` (`CAPABILITIES`, `capabilitiesOf`, `can`, `canAny`) cùng quy ước với `backend/src/auth/capabilities.ts`. Thay 12 chỗ rẽ nhánh `user.role === '…'` ở `(admin)/layout.tsx`, `(main)/layout.tsx`, `(main)/page.tsx`, `(main)/dashboard/page.tsx` (3 chỗ), `(main)/post/page.tsx` (2 chỗ), `(auth)/login/page.tsx` (3 chỗ, gom thành `landingPathFor`), `components/layouts/header.tsx` (2 chỗ), `components/profiles/security.tsx`, `(admin)/admin/users/page.tsx` (2 nút). Nhãn vai trò hiển thị trong bảng quản trị vẫn theo `role` vì đó là nhãn của **người được quản lý**, không phải người đăng nhập.
- Mã: `WEB-007`; `LC-001`, `ADR-011`, `ENG-009`
- File: `frontend/src/lib/auth/capabilities.ts` và 9 file màn/component nêu trên
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error (18 warning cũ); `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: chưa mở `npm run dev` kiểm bằng ba tài khoản thật (ADMIN/LANDLORD/RENTER); `packages/` chưa có kiểu dùng chung nên hai bên chép quy ước (`ENG-008`)
