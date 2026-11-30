# Đã làm — frontend — auth

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Test `can()` ba vai trò và sửa ba lỗi cấu hình CI (`WEB-007`, `WEB-003`)

- Việc 1 — **`can()` chưa có test nào**: nó quyết định ẩn/hiện lối vào khu quản trị ở `(main)/layout.tsx`, `(admin)/layout.tsx`, `header.tsx`. Sai một chiều thì hoặc người thuê thấy menu quản trị (bấm vào 403, tưởng hệ thống lỗi), hoặc admin không thấy đường vào. Không ai phát hiện bằng cách đọc code.
  - `src/lib/auth/capabilities.test.ts`: **17 ca** `AC-WEB-001…017` — ba vai trò, `capabilities` thật **thắng** `role`, `null` không có quyền gì, vai trò lạ **không** rơi vào admin, `canAny`.
  - Chạy bằng `npm run test:unit` (biên dịch bằng `tsc` rồi `node`, chưa cần thêm test runner — web vẫn chưa có). Đã nối vào CI.
- Việc 2 — **ba lỗi cấu hình trong job CI** (tìm ra khi đọc lại file, không phải khi chạy — máy này không có Actions runner):
  1. Job `frontend` **không build `packages/*`** trước khi web `npm ci`. `file:` dependency **copy** `dist/` lúc cài, nên `tsc` sẽ báo thiếu kiểu (`RoomResponse` không tồn tại) dù mã nguồn gói đúng.
  2. Lệnh build gói dùng `npx tsc` — gói **chưa khai `typescript`** (`packages/AGENTS.md` ghi rõ), nên `npx` chỉ in "This is not the tsc command you are looking for" và **build im lặng không xảy ra**. Đổi sang `./backend/node_modules/.bin/tsc`.
  3. `FRONTEND_URL` (CORS) và `E2E_BASE_URL` (Playwright) từng lệch `localhost` / `127.0.0.1` → `PIT-213`; nay đặt cả hai `127.0.0.1:3000`. Backend nền đổi sang `nohup … & disown` vì mỗi step Actions là một shell riêng, và thêm bước **in log** khi backend không lên.
- Mã: `WEB-007`, `WEB-003`, `ADR-011`; `AC-WEB-001…017`; `PIT-213`
- File: `frontend/src/lib/auth/capabilities.test.ts`, `frontend/package.json` (`test:unit`), `.github/workflows/ci.yml`, `.gitignore` (`frontend/.test-out/`)
- Kiểm: `npm run typecheck` đạt; `npm run test:unit` **17/17** đạt; `npm run lint` 0 lỗi; `npm run build` đạt. Xác nhận lệnh build gói của CI chạy đúng trên máy (`./backend/node_modules/.bin/tsc -p packages/…`). Kiểm nội dung YAML bằng `node` (không mojibake, đủ 4 job, có `test:unit`/`typecheck`/`E2E_BASE_URL`).
- Commit: `test(web): kiểm can() ba vai trò, sửa ba lỗi cấu hình CI`
- Còn lại: **chưa chạy thử trên GitHub Actions thật** — máy này không có runner, nên ba lỗi trên được tìm bằng đọc file chứ chưa có bằng chứng job xanh trên CI

### Tách nhãn `components/profiles/*` ra `lib/messages/profile.ts` (nốt `WEB-001` bước 1)

- Việc: bốn tab còn lại của `/profile` vẫn viết cứng **34 chuỗi** tiếng Việt trong component: `personal` (12), `security` (11), `notification` (9), `saved-rooms` (2).
  - `PROFILE_MESSAGES` gồm: thông điệp validate của `zod`, toast, nhãn vai trò, `confirm()` xoá tài khoản, và nhãn 3 tuỳ chọn thông báo.
  - Nhãn tab chính đã nằm ở `messages/auth.ts` từ trước (`tabPersonal`…`tabDisputes`) vì cùng nhóm màn người dùng — không tách sang file mới để tránh hai nguồn cho cùng một chỗ.
  - Một chỗ khó: câu `Cập nhật thành công! Bạn đã chuyển sang ${…}` là template literal nên thay bằng `replace` chuỗi đơn không khớp; phải sửa tay thành `${M.updateSuccessRole} ${…}`.
- Mã: `WEB-001`; `SCR-USER-01`; `LC-005`
- File: `frontend/src/lib/messages/profile.ts`, `frontend/src/components/profiles/{personal,security,notification,saved-rooms}.tsx`, `frontend/src/app/(main)/profile/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi (16 cảnh báo có sẵn); `npm run build` đạt; `npm run test:e2e` web **17/17** đạt. Quét lại `components/profiles/*`: **0** chuỗi tiếng Việt viết cứng (`my-disputes.tsx` và `saved-searches.tsx` đã dùng messages từ trước). Đã mở `/profile?tab=personal|security|notifications` trên `npm run dev`: nhãn hiển thị giống hệt trước khi tách.
- Commit: `refactor(web): tách nhãn trang cá nhân ra lib/messages`
- Còn lại: `hooks/useSocket.ts` (thông báo mất kết nối) — chỗ cuối cùng chưa tách của `WEB-001` bước 1.

### Tách nhãn tiếng Việt của `(auth)` ra `lib/messages/auth.ts` (lead)

- Việc: bước 1 của `WEB-001` cho ba màn xác thực — trước đó `forgot-password` có **175** ký tự tiếng Việt viết cứng trong component, đổi câu chữ phải sửa rải rác và không ai kiểm được chỗ nào còn sót.
  - Thêm `lib/messages/auth.ts` (`AUTH_MESSAGES`), gồm cả thông điệp validate của `zod` (email, độ dài mật khẩu, họ tên) — chúng hiện lên màn nên cũng là chuỗi hiển thị.
  - Thay ở `/login`, `/register`, `/forgot-password` và tab của `/profile`. Nhãn tab trang cá nhân để trong cùng file vì đó cũng là chuỗi của `(auth)`/người dùng.
  - **Không** đưa vào đây thông điệp lỗi nghiệp vụ của backend: chúng hiện nguyên văn từ API (`error.response?.data?.message || …`), nguồn sự thật nằm ở backend.
- Mã: `WEB-001`; `SCR-AUTH-01`, `SCR-AUTH-02`, `SCR-AUTH-03`, `SCR-USER-01`; `LC-005` (chưa cài `next-intl`, nên đây là hằng số chứ không phải hàm dịch)
- File: `frontend/src/lib/messages/auth.ts`, `frontend/src/app/(auth)/{login,register,forgot-password}/page.tsx`, `frontend/src/app/(main)/profile/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi (16 cảnh báo có sẵn); `npm run build` đạt; `npm run test:e2e` 17/17 đạt. Đã mở trên `npm run dev`: `/login` (Email, Mật khẩu, Quên mật khẩu?, Đăng nhập, HOẶC, Tiếp tục với Google, Đăng kí ngay), `/register` (Tạo tài khoản, Tìm phòng/Cho thuê, Họ và tên), `/forgot-password` (bước 1 đầy đủ) — chữ hiển thị giống hệt trước khi tách.
- Còn lại: `(admin)`, `chat` có file messages riêng (`admin.ts`, `chat.ts`) nhưng còn vài chuỗi trong `components/profiles/*` và `components/layouts/header.tsx`; `WEB-001` bước 2 (cài `next-intl`) vẫn hoãn theo `LC-005`.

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
