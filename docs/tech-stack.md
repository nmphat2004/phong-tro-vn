# Công nghệ đang dùng

> **Tóm tắt:** Danh mục thư viện, image và dịch vụ ngoài có thật trong repo, kèm phiên bản khai trong `package.json` và phiên bản cài thật trong `package-lock.json`. Gần như toàn bộ phụ thuộc đang khai dạng `^x.y.z` — chưa ghim chính xác.
> **Đọc khi:** Thêm, đổi hay bỏ một phụ thuộc, image hoặc dịch vụ ngoài; cần biết bản đang chạy.
> **Không cần đọc nếu:** Chỉ sửa mã trong phạm vi các phụ thuộc đã có.

Nguồn: `backend/package.json`, `backend/package-lock.json`, `frontend/package.json`, `frontend/package-lock.json`, `docker-compose.yml`. "Phiên bản khai" là chuỗi trong `package.json`; "Bản cài" là bản thực tế trong lockfile tại lần cài gần nhất.

Trạng thái: **Đang dùng** = có trong code hoặc cấu hình; **Khai nhưng không thấy dùng** = có trong `package.json`, chưa thấy import (đã rà theo tên gói, chưa rà từng file); **Chỉ khai trong tài liệu** = README nhắc, code không có.

## 1. Nền tảng

| Công nghệ | Phiên bản khai | Bản cài | Nơi dùng | Trạng thái |
|---|---|---|---|---|
| Node.js | không khai (`engines` không có) | — | Cả hai app | Đang dùng; README ghi "Node.js >= 20" (theo `engines` của `next` `>=20.9.0` và `@nestjs/core` `>= 20`) |
| npm | không khai (`packageManager` không có) | — | Cả hai app, `package-lock.json` riêng | Đang dùng (`ADR-006`, `LC-002` đã chốt: giữ `npm` + `file:` cho `packages/`) |
| TypeScript | backend `^5.7.3`, frontend `^5` | 5.9.3 (cả hai) | Backend Nest, web Next | Đang dùng |
| PostgreSQL | image `postgres:15-alpine` | tag 15 | `docker-compose.yml` | Đang dùng |
| `@phongtro/shared-types` | `0.1.0` (ghim, `private: true`) | nội bộ `packages/shared-types` | Backend + frontend, khai `"file:../packages/shared-types"` | Đang dùng (`ENG-008`, `API-002`); gói chưa khai `typescript` riêng nên build mượn `tsc` của `backend/` |
| `@phongtro/money` | `0.1.0` (ghim, `private: true`) | nội bộ `packages/money` | Backend + frontend, khai `"file:../packages/money"` | Đang dùng (`FR-MONEY-001`): cộng/trừ/làm tròn tiền trên `bigint` đồng |
| `@playwright/test` | **`1.56.1` (ghim)** | 1.56.1 | `frontend/e2e/`, `frontend/playwright.config.ts` | Đang dùng (`WEB-003`); ba luồng: đăng nhập, tìm phòng, đăng tin |
| `@nestjs/throttler` | **`6.4.0` (ghim)** | 6.4.0 | `backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts` | Đang dùng (`API-008`): 100 req/phút toàn cục, `login` 10/phút, `forgot-password` 3/phút |
| `pdfkit` | **`0.17.2` (ghim)** | 0.17.2 | `backend/src/lease/lease.pdf.ts` | Đang dùng (`FR-LEASE-001`): sinh PDF hợp đồng thuê. **Font mặc định của PDFKit không có dấu tiếng Việt** → nhúng DejaVu Sans ở `backend/assets/fonts` |
| `dejavu-fonts-ttf` | **`2.37.3` (ghim)** | 2.37.3 | `backend/assets/fonts/` (chép ra từ `node_modules`) | Font Unicode cho PDF, giấy phép tự do (Bitstream Vera + DejaVu public domain), có chép `LICENSE-DejaVu.txt`. Dùng font hệ thống thì hỏng trên CI Linux |

## 2. Frontend — `frontend/` (Next.js App Router)

| Công nghệ | Phiên bản khai | Bản cài | Nơi dùng | Trạng thái |
|---|---|---|---|---|
| `next` | **`16.1.6` (ghim)** | 16.1.6 | Framework web; route tiếng Việt ở `frontend/src/app/`; `next.config.ts` khai `images.remotePatterns` cho `images.unsplash.com` và `res.cloudinary.com` | Đang dùng |
| `react` | **`19.2.3` (ghim)** | 19.2.3 | Giao diện | Đang dùng |
| `react-dom` | **`19.2.3` (ghim)** | 19.2.3 | Render | Đang dùng |
| `tailwindcss` | `^4` | 4.2.1 | Kiểu dáng; `@tailwindcss/postcss` `^4` → 4.2.1 | Đang dùng |
| `@tanstack/react-query` | `^5.90.21` | 5.90.21 | Trạng thái máy chủ, đệm truy vấn | Đang dùng |
| `zustand` | `^5.0.11` | 5.0.11 | Trạng thái cục bộ: `frontend/src/stores/auth.store.ts`, `chat.store.ts`, `theme.store.ts` | Đang dùng |
| `axios` | `^1.13.6` | 1.13.6 | HTTP client: `frontend/src/lib/axios.ts` | Đang dùng |
| `socket.io-client` | `^4.8.3` | 4.8.3 | Chat thời gian thực: `frontend/src/hooks/useSocket.ts` | Đang dùng |
| `leaflet` | `^1.9.4` | 1.9.4 | Bản đồ: `frontend/src/components/room/room-map.tsx` | Đang dùng |
| `react-leaflet` | `^5.0.0` | 5.0.0 | Bọc Leaflet cho React | Đang dùng |
| `@react-oauth/google` | `^0.13.5` | 0.13.5 | Nút đăng nhập Google | Đang dùng |
| `react-hook-form` | `^7.71.2` | 7.71.2 | Form đăng nhập, đăng ký, đăng tin | Đang dùng |
| `@hookform/resolvers` | `^5.2.2` | 5.2.2 | Nối zod với form | Đang dùng |
| `zod` | `^4.3.6` | 4.3.6 | Kiểm form phía web | Đang dùng |
| `@base-ui/react` | `^1.3.0` | 1.3.0 | Thành phần nền (input…); xuất hiện ở `register/page.tsx` | Đang dùng |
| `shadcn` | `^4.0.6` | 4.0.6 | CLI sinh thành phần; cấu hình `components.json` | Đang dùng (công cụ) |
| `class-variance-authority` | `^0.7.1` | 0.7.1 | Biến thể thành phần | Đang dùng |
| `clsx`, `tailwind-merge` | `^2.1.1`, `^3.5.0` | 2.1.1, 3.5.0 | Ghép lớp CSS | Đang dùng |
| `lucide-react` | `^0.577.0` | 0.577.0 | Biểu tượng | Đang dùng |
| `motion` | `^12.42.0` | 12.42.0 | Hoạt hoạ: `frontend/src/components/room/room-recommendation.tsx` (`motion/react`) | Đang dùng |
| `sonner` | `^2.0.7` | 2.0.7 | Thông báo nổi (`toast`) | Đang dùng |
| `next-themes` | `^0.4.6` | 0.4.6 | Đọc theme cho `sonner`: `frontend/src/components/ui/sonner.tsx`; theme chính do `theme.store.ts` + script nhúng ở `layout.tsx` | Đang dùng |
| `tw-animate-css` | `^1.4.0` | 1.4.0 | Nạp ở `frontend/src/app/globals.css` | Đang dùng |
| `@dnd-kit/core`, `sortable`, `utilities` | `^6.3.1`, `^10.0.0`, `^3.2.2` | 6.3.1, 10.0.0, 3.2.2 | Kéo–thả ảnh phòng: `frontend/src/app/(main)/post/page.tsx` | Đang dùng |
| `eslint-config-next` | **`16.1.6` (ghim)** | 16.1.6 | Lint web | Đang dùng |
| `eslint` | `^9` | 9.39.4 | Lint | Đang dùng |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/leaflet` | `^20`, `^19`, `^19`, `^1.9.21` | 20.19.37, 19.2.14, 19.2.3, 1.9.21 | Kiểu TypeScript | Đang dùng |
| Google Maps JavaScript SDK (`@googlemaps/*`) | — | — | — | **Không có.** Bản đồ dùng Leaflet (ADR-010) |

## 3. Backend — `backend/` (NestJS)

| Công nghệ | Phiên bản khai | Bản cài | Nơi dùng | Trạng thái |
|---|---|---|---|---|
| `@nestjs/common`, `@nestjs/core` | `^11.0.1` | 11.1.16 | Khung | Đang dùng |
| `@nestjs/platform-express` | `^11.0.1` | 11.1.16 | HTTP (Express dưới) | Đang dùng |
| `@nestjs/config` | `^4.0.3` | 4.0.3 | Đọc biến môi trường | Đang dùng |
| `@nestjs/jwt` | `^11.0.2` | 11.0.2 | Ký/xác thực access và refresh token | Đang dùng |
| `@nestjs/passport`, `passport`, `passport-jwt`, `passport-local` | `^11.0.5`, `^0.7.0`, `^4.0.1`, `^1.0.0` | 11.0.5, 0.7.0, 4.0.1, 1.0.0 | Chiến lược xác thực: `auth/strategies/jwt.strategy.ts` | Đang dùng (riêng `passport-local` khó thấy dùng, `login` tự so bcrypt) |
| `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io` | `^11.1.17`, `^11.1.17`, `^4.8.3` | 11.1.17, 11.1.17, 4.8.3 | `chat/chat.gateway.ts`, namespace `chat` | Đang dùng |
| `@nestjs/swagger`, `swagger-ui-express` | `^11.2.6`, `^5.0.1` | 11.2.6, 5.0.1 | Tài liệu API ở `/api/docs` | Đang dùng |
| `@prisma/client`, `prisma` | `^5.22.0` | 5.22.0 | Truy cập CSDL, migration | Đang dùng |
| `class-validator`, `class-transformer` | `^0.14.4`, `^0.5.1` | 0.14.4, 0.5.1 | Kiểm DTO ở biên (`ValidationPipe` `whitelist` + `transform`) | Đang dùng |
| `bcryptjs` | `^3.0.3` | 3.0.3 | Băm mật khẩu | Đang dùng |
| `google-auth-library` | `^10.6.2` | 10.6.2 | Xác thực id token Google | Đang dùng |
| `@google/generative-ai` | `^0.24.1` | 0.24.1 | Gọi Gemini (cảm xúc, giá, phân tích) | Đang dùng |
| `cloudinary` | `^2.9.0` | 2.9.0 | Tải ảnh phòng | Đang dùng |
| `multer`, `@types/multer` | `^2.1.1`, `^2.1.0` | 2.1.1, 2.1.1 | Nhận tệp tải lên | Đang dùng |
| `nodemailer`, `@types/nodemailer` | `^8.0.7`, `^8.0.0` | 8.0.7, 8.0.7 | Gửi mã đặt lại mật khẩu qua Gmail | Đang dùng |
| `axios` | `^1.15.2` | 1.15.2 | Gọi Nominatim và Overpass | Đang dùng |
| `reflect-metadata`, `rxjs` | `^0.2.2`, `^7.8.1` | 0.2.2, 7.8.2 | Nest bắt buộc | Đang dùng |
| `@nestjs/schedule` | `6.0.1` (ghim) | 6.0.1 | Job theo lịch: tính lại điểm uy tín, tính lại ước lượng giá (`FR-TRUST-003`, `FR-PRICE-004`) | Đang dùng |
| `exifr` | `7.1.3` (ghim) | 7.1.3 | Đọc EXIF ảnh trước khi nén: ngày chụp, GPS, cờ thiếu EXIF (`FR-UPLOAD-007`) | Đang dùng |
| `@nestjs/cli` | `^11.0.0` | 11.0.16 | `nest build`, `nest start` | Đang dùng |
| `jest`, `ts-jest`, `@types/jest`, `supertest` | `^30.0.0`, `^29.2.5`, `^30.0.0`, `^7.0.0` | 30.3.0, 29.4.6, 30.x, 7.2.2 | 23 suite / 158 unit test (`backend/src/**/*.spec.ts`) + 10 test E2E API (`backend/test/app.e2e-spec.ts`) | Đang dùng |
| `eslint`, `typescript-eslint`, `eslint-config-prettier`, `eslint-plugin-prettier` | `^9.18.0`, `^8.20.0`, `^10.0.1`, `^5.2.2` | 9.39.4, 8.57.0, 10.1.8, — | Lint backend; nhiều file tắt luật bằng `eslint-disable` | Đang dùng |
| `prettier` | `^3.4.2` | 3.8.1 | Định dạng | Đang dùng |
| `ts-node` | `^10.9.2` | 10.9.2 | Chạy `prisma/seed.ts` | Đang dùng |
| `ioredis` | `5.4.1` (ghim chính xác) | 5.4.1 | Client Redis cho rate limit và cache trạng thái tài khoản | Đang dùng — **tuỳ chọn**, chỉ hoạt động khi có `REDIS_URL` (`API-008`, `ENG-040`) |
| `@sendgrid/mail` | — | — | — | **Không có**; gửi thư bằng `nodemailer` qua Gmail |

## 4. Dữ liệu và hạ tầng local

| Công nghệ | Phiên bản khai | Bản cài | Nơi dùng | Trạng thái |
|---|---|---|---|---|
| PostgreSQL | `postgres:15-alpine` | tag 15 | `docker-compose.yml`, dịch vụ `postgres`, cổng `5432`, volume `postgres_data` | Đang dùng |
| Prisma Migrate | 5.22.0 | 5.22.0 | `backend/prisma/migrations/` — 13 thư mục (`ENG-002`/`API-001` đồng bộ 7 thư mục tại M1, bổ sung 6 migration sau đó), đã khớp `schema.prisma` | Đang dùng |
| Redis | `redis:7-alpine` | 7 | Bộ đếm rate limit + cache trạng thái tài khoản dùng chung giữa các instance | **Tuỳ chọn** (`API-008`, `ENG-040`): `docker compose up -d redis` + `REDIS_URL`. Không dựng thì backend tự rơi về bộ nhớ trong tiến trình. Chỉ cần khi chạy **nhiều hơn một** instance |

`docker-compose.yml` chỉ dựng một dịch vụ `postgres`; backend và frontend chạy bằng `npm` trên máy. Mật khẩu CSDL đọc từ `${POSTGRES_PASSWORD}` (mẫu ở `backend/.env.example`) — `ENG-006` đã xong; mật khẩu cũ `2004` vẫn nằm trong lịch sử git nên phải xoay.

## 5. Dịch vụ ngoài

| Dịch vụ | Phiên bản / gói | Nơi dùng | Trạng thái |
|---|---|---|---|
| Cloudinary | `cloudinary` 2.9.0 | `backend/src/upload/upload.service.ts`; ảnh hiển thị qua `res.cloudinary.com` (`next.config.ts`) | Đang dùng |
| Google Gemini | mô hình `gemini-3-flash-preview`, gọi qua `@google/generative-ai` 0.24.1 | `backend/src/analytics/ai.service.ts`; biến `GEMINI_API_KEY`, `GEMINI_API_KEY_BACKUP` | Đang dùng |
| Google Identity | `@react-oauth/google` 0.13.5 (web), `google-auth-library` 10.6.2 (máy chủ) | Đăng nhập Google | Đang dùng |
| Nominatim (OpenStreetMap) | API công cộng, `axios` | `rooms/geocoding.service.ts`, `analytics/geocoding.service.ts`, `analytics/neighborhood.service.ts` | Đang dùng |
| Overpass API | API công cộng (`overpass-api.de`, `overpass.kumi.systems`) | `analytics/neighborhood.service.ts` | Đang dùng |
| Ô bản đồ | URL `mt1.google.com/vt/...` (đang chuyển sang `tile.openstreetmap.org`) | `frontend/src/components/room/room-map.tsx` | `LC-003` đã chốt `ADR-010`: chuyển sang `tile.openstreetmap.org` ở `WEB-005` |
| Gmail SMTP | `nodemailer` 8.0.7, `service: 'gmail'` | `backend/src/auth/mail.service.ts`; biến `MAIL_USER`, `MAIL_PASS` | Đang dùng |

## 6. Ghim bản chính xác

Hầu hết phụ thuộc khai dạng `^x.y.z`: bản thật chỉ cố định bởi lockfile, không cố định bởi `package.json`. Cài mới không có lockfile, hoặc xoá lockfile, là tự động nhận bản mới.

Đã ghim đúng (không `^`): `next`, `react`, `react-dom`, `eslint-config-next` ở frontend. Còn lại đều dùng `^`.

| Việc | Mã | Ghi chú |
|---|---|---|
| Chuyển mọi `^x.y.z` thành `x.y.z` bằng đúng bản trong lockfile (bảng trên) | chưa có số — xin ở [todo/backend.md](progress/todo/backend.md) hoặc [todo/frontend.md](progress/todo/frontend.md) | Giữ `package-lock.json`; chạy `npm ci` sau khi sửa để kiểm |
| Ghim ảnh `postgres:15-alpine` sang tag cụ thể (ví dụ `postgres:15.13-alpine`) | như trên | `15-alpine` trôi theo bản vá; ghim để dựng lại môi trường giống nhau |
| Khai `engines.node` và `packageManager` ở hai `package.json` | như trên | Chưa có; `LC-002` đã chốt giữ `npm` + `file:` dependency cho `packages/*` (`ADR-006`) |
| Bỏ gói khai mà không dùng | như trên | Lần rà đầu: `motion`, `next-themes`, `tw-animate-css`, `@dnd-kit/*` **đều có dùng** — không bỏ |
| Thêm `.env.example` vào `backend/` | `ENG-006` (đã xong) | `backend/.env.example` đã có, chỉ ghi tên biến và giá trị mẫu |

## 7. Lệch đã biết

| Lệch | Sự thật trong repo | Cần làm |
|---|---|---|
| README gốc ghi **Next.js 14** | `frontend/package.json` khai `next: 16.1.6`, `react: 19.2.3` | Sửa README gốc, hoặc chép sự thật này lên README và coi README là nguồn. Tài liệu này theo `package.json` |
| README gốc ghi Tailwind mà không nêu bản | `frontend/package.json` khai `tailwindcss: ^4` → 4.2.1 | Ghi bản 4 vào README |
| README gốc ghi **Redis** dùng cho đệm và phiên | Không có client Redis trong code; `docker-compose.yml` không có Redis (`LC-004` đã chốt bỏ Redis, `ADR-017`) | Đã xoá Redis khỏi tài liệu stack |
| README gốc ghi `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Code web không đọc biến này; bản đồ dùng Leaflet (`LC-003` đã chốt `tile.openstreetmap.org`, `WEB-005`) | Đã chốt `ADR-010`; sửa code ở `WEB-005` |
| README gốc ghi cổng API `4000` trong biến mẫu | `main.ts` mặc định `8080` | Sửa mẫu biến môi trường trong README |
| README gốc ghi frontend chạy "Redis, NestJS backend, Next.js" bằng `docker-compose up` | `docker-compose.yml` chỉ có `postgres` | Sửa README |
| `backend/package.json` khai `jest` (trước đây chưa có test) | Đã có 23 suite / 158 unit test + 10 test E2E API ở `backend/test/app.e2e-spec.ts` (đã test thật `GET /rooms`, `GET /rooms/amenities`, auth, đăng tin, trạng thái) | Mở rộng E2E API đủ luồng còn lại của `ENG-003` ở [todo/backend.md](progress/todo/backend.md) ([ADR-016](architecture/decisions.md)) |
