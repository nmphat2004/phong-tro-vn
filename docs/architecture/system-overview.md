# Tổng quan hệ thống

> **Tóm tắt:** Phòng trọ VN gồm một ứng dụng web Next.js, một API NestJS chạy chung tiến trình với máy chủ Socket.io, một CSDL PostgreSQL 15 qua Prisma, và vài dịch vụ ngoài (Cloudinary, Gemini, OpenStreetMap, Gmail). Không chia microservice. Ranh giới duy nhất: controller ánh xạ, service là nghiệp vụ, Prisma là đường CSDL.
> **Đọc khi:** Mới vào dự án, hoặc cần biết một yêu cầu đi qua những thành phần nào trước khi sửa.
> **Không cần đọc nếu:** Đã nắm kiến trúc; cần chi tiết bảng và trạng thái thì đọc [data-model.md](data-model.md).

Dự án có hai thư mục chạy được (`frontend/`, `backend/`) ở gốc `D:\vscode\phong-tro-vn`. Thư mục thứ ba `packages/` **mới có khung** (chỉ `AGENTS.md` và `README.md`, chưa có mã), là nơi sẽ chia sẻ kiểu TypeScript và cấu hình giữa hai app (ADR-001 ở [decisions.md](decisions.md), việc `ENG-008`).

## 1. Sơ đồ

```mermaid
flowchart TB
    U["Người dùng: trình duyệt"]
    subgraph FE["frontend/ — Next.js 16.1 App Router"]
        P["Route tiếng Việt: /, /rooms, /rooms/[id], /post, /dashboard, /chat, /profile, /login, /register, /forgot-password, /admin/*"]
        ST["Zustand store + TanStack Query"]
        AX["axios: baseURL NEXT_PUBLIC_API_URL, Bearer token từ localStorage"]
    end
    subgraph BE["backend/ — NestJS 11, một tiến trình"]
        C["11 controller REST dưới /api"]

        subgraph MOD["11 module"]
            M1["auth, users, rooms, reviews, chat"]
            M2["notifications, upload, fraud"]
            M3["analytics, recommendation, admin"]
        end
        GW["ChatGateway: Socket.io namespace /chat"]
        PR["PrismaClient"]
    end
    DB[("PostgreSQL 15, CSDL phong_tro_vn")]
    EXT1["Cloudinary: ảnh phòng"]
    EXT2["Google Gemini: cảm xúc, định giá, phân tích"]
    EXT3["Nominatim + Overpass (OpenStreetMap): toạ độ, tiện ích quanh"]
    EXT4["Gmail qua nodemailer: mã đặt lại mật khẩu"]
    TILE["Ô bản đồ mt1.google.com trong Leaflet"]
    GAPI["Google Identity (@react-oauth/google)"]

    U --> P --> ST --> AX
    AX -- "HTTP /api" --> C
    U -- "Socket.io /chat" --> GW
    C --> MOD --> PR --> DB
    GW --> MOD
    M2 --> EXT1
    M3 --> EXT2
    M3 --> EXT3
    M1 --> EXT4
    P --> TILE
    U --> GAPI
```

Điểm cần đọc đúng trên sơ đồ:

- Chuỗi thật là **Next.js → `/api` (REST) hoặc `/chat` (Socket.io) → controller → service → Prisma → PostgreSQL**. Không có BFF, không có API gateway, không có service trung gian.
- Cổng mặc định của API là `8080` (`backend/src/main.ts`), tiền tố `/api` do Nest đặt mặc định; tài liệu Swagger ở `/api/docs`.
- `frontend/src/lib/axios.ts` lấy `NEXT_PUBLIC_API_URL` làm gốc, gắn `Authorization: Bearer <accessToken>` lấy từ `localStorage` (`frontend/src/stores/auth.store.ts`).
- Socket.io: client nối với `auth: { token }` (`frontend/src/hooks/useSocket.ts`), máy chủ xác thực bằng `JWT_SECRET` (`backend/src/chat/chat.gateway.ts`).
- Bản đồ hiển thị bằng **Leaflet** (`frontend/src/components/room/room-map.tsx`), ô bản đồ tải từ `mt1.google.com`; toạ độ lấy từ `/analytics/geocode` (Nominatim) khi phòng chưa có `lat`/`lng`. Không có Google Maps SDK ở code hiện tại.
- Đăng nhập Google chạy hai phía: `@react-oauth/google` ở web lấy credential, gửi `POST /auth/google`, backend xác thực bằng `google-auth-library`.

## 2. Mười một module backend

Danh sách lấy từ `backend/src/app.module.ts`. "Phụ thuộc" là module gọi trực tiếp service của module khác hoặc dùng `PrismaService`.

| # | Module | Thư mục | Trách nhiệm | Phụ thuộc module khác | Controller / tiền tố |
|---|---|---|---|---|---|
| 1 | `auth` | `backend/src/auth/` | Đăng ký, đăng nhập JWT (access 15 phút + refresh 7 ngày), Google OAuth, quên mật khẩu qua mã 6 số, guard `JwtGuard`/`AdminGuard`/`LandlordGuard` | `users`, `prisma`, `mail` (nội bộ) | `AuthController` — `auth` |
| 2 | `users` | `backend/src/users/` | Hồ sơ người dùng, đổi mật khẩu, xoá mềm, phòng đã lưu | `prisma`, `notifications` | `UsersController` — `users` |
| 3 | `rooms` | `backend/src/rooms/` | Đăng/sửa/xoá tin, tìm kiếm và lọc, chi tiết phòng (tăng `viewCount`), báo cáo tin, danh mục tiện ích, geocode địa chỉ | `prisma`, `fraud` (`FakeListingService`) | `RoomsController` — `rooms` |
| 4 | `reviews` | `backend/src/reviews/` | Đánh giá phòng: điều kiện, chấm gian lận, tính lại `avgRating`, phân tích cảm xúc (đánh giá đã có cũng chạy lại chấm gian lận khi admin xem) | `prisma`, `fraud` (`FakeReviewService`), `analytics` (`AiService`), `notifications` | `ReviewsController` — `rooms/:roomId/reviews` |
| 5 | `chat` | `backend/src/chat/` | Hội thoại theo phòng, tin nhắn REST + Socket.io, đếm chưa đọc | `prisma`, `notifications` | `ChatController` — `chat`; `ChatGateway` — namespace `chat` |
| 6 | `notifications` | `backend/src/notifications/` | Tạo và đọc thông báo, tuỳ chọn thông báo | `prisma` | `NotificationsController` — `notifications` |
| 7 | `upload` | `backend/src/upload/` | Tải ảnh lên Cloudinary, cắt khung 1280×720, trả `url` + `etag` | Cloudinary SDK (không dùng Prisma) | `UploadController` — `upload` |
| 8 | `fraud` | `backend/src/fraud/` | Chấm điểm tin đăng ảo (`FakeListingService`, 6 luật) và đánh giá ảo (`FakeReviewService`, 8 luật); tự đổi `Room.status`, gửi thông báo | `prisma`, `notifications` | `FraudController` — `fraud` |
| 9 | `analytics` | `backend/src/analytics/` | Ước lượng giá (OLS + Gemini), tiện ích quanh phòng (Overpass/Nominatim), geocode, gợi ý theo mùa, lớp gọi Gemini dùng chung | `prisma`, Gemini, OSM | `AnalyticsController` — `analytics` |
| 10 | `recommendation` | `backend/src/recommendation/` | Gợi ý phòng bằng cosine similarity trên phòng đã lưu/đã đánh giá, cold start trả phòng nổi bật | `prisma` | `RecommendationController` — `recommendations` |
| 11 | `admin` | `backend/src/admin/` | Số liệu tổng, quản lý người dùng (khoá, xác minh), phòng (đổi trạng thái, xoá, xem điểm gian lận), đánh giá (duyệt, xoá), báo cáo | `prisma`, `fraud`, lặp lại hàm tính `avgRating` | `AdminController` — `admin`, bọc `JwtGuard` + `AdminGuard` |

Module `prisma` là module hạ tầng (không nghiệp vụ), cung cấp `PrismaService` toàn cục.

Điểm lệch cần biết trước khi đọc code:

- `rooms.service.ts` dài **1.883 dòng**, vượt xa trần 500 dòng mà thiết kế bộ tài liệu đặt ra (mục 7.3 của thiết kế; khuôn NEO là `docs/conventions/coding-rules.md`). Đây là file lớn nhất backend.
- `chat.gateway.ts` tắt 5 luật ESLint ở đầu file và vẫn `console.log`; `chat.service.ts` tắt 4 luật.
- `admin.service.ts` copy nguyên hàm `updateRoomRating` từ `reviews.service.ts` — hai bản phải sửa cùng lúc.
- `AiService` ném lỗi trong hàm dựng nếu thiếu `GEMINI_API_KEY` (`backend/src/analytics/ai.service.ts`), nên toàn bộ backend không khởi động được khi thiếu biến này. Đây là hành vi "thiếu cấu hình là cấm" nhưng chặn cả những luồng không dùng AI (đăng nhập, đăng tin) — xem `BR-DATA-005`.

## 3. Cây route frontend ↔ module backend

Route lấy từ `frontend/src/app/`. Giao diện là client component, React Query gọi axios tới API; không có Server Action hay Route Handler tự viết.

| Nhóm route | Đường dẫn | Màn | Module backend phục vụ |
|---|---|---|---|
| Chung | `/` | Trang chủ, phòng mới/nổi bật | `rooms` (`GET /rooms`), `recommendation` (`GET /recommendations`) |
| Phòng | `/rooms` | Tìm kiếm, lọc, sắp xếp | `rooms` (`GET /rooms`, `GET /rooms/amenities`) |
| Phòng | `/rooms/[id]` | Chi tiết phòng: ảnh, bản đồ, đánh giá, nút lưu, nút chat | `rooms` (`GET /rooms/:id`), `reviews`, `analytics` (`GET /analytics/geocode`, `/analytics/neighborhood`), `users` (`saved-rooms`) |
| Đăng tin | `/post`, `/post/[id]` | Form đăng và sửa tin | `rooms` (`POST /rooms`, `PUT /rooms/:id`), `upload` (`POST /upload/images`), `analytics` (`GET /analytics/price-estimate`) |
| Chủ phòng | `/dashboard` | Tin đã đăng, hội thoại, đổi trạng thái | `rooms` (`GET /rooms/my-rooms`, `PUT /rooms/:id`), `chat` (`GET /chat/conversations`) |
| Trò chuyện | `/chat` | Hộp thư và cửa sổ chat thời gian thực | `chat` (REST + Socket.io) |
| Cá nhân | `/profile` | Hồ sơ, phòng đã lưu, thông báo, tuỳ chọn thông báo | `users`, `chat`, `notifications` |
| Xác thực | `/login` | Đăng nhập, đăng nhập Google | `auth` (`POST /auth/login`, `POST /auth/google`) |
| Xác thực | `/register` | Đăng ký | `auth` (`POST /auth/register`) |
| Xác thực | `/forgot-password` | Xin mã, xác nhận mã, đặt lại mật khẩu | `auth` (`POST /auth/forgot-password`, `/verify-reset-code`, `/reset-password`) |
| Quản trị | `/admin/dashboard` | Số liệu, hàng chờ duyệt | `admin` (`GET /admin/stats`, `GET /admin/rooms?status=PENDING`) |
| Quản trị | `/admin/users` | Khoá, xác minh người dùng | `admin` (`GET /admin/users`, `PUT /admin/users/:id/ban`, `/verify`) |
| Quản trị | `/admin/rooms` | Duyệt/ẩn/đổi trạng thái tin, xem điểm gian lận | `admin` (`GET /admin/rooms`, `PUT /admin/rooms/:id/status`, `GET /admin/rooms/:id/fraud`, `DELETE /admin/rooms/:id`) |
| Quản trị | `/admin/reviews` | Duyệt đánh giá, xem điểm gian lận | `admin` (`GET /admin/reviews`, `PUT /admin/reviews/:id/status`, `DELETE /admin/reviews/:id`) |
| Quản trị | `/admin/reports` | Xử lý báo cáo | `admin` (`GET /admin/reports`, `PUT /admin/reports/:id/status`, `PUT /admin/rooms/:id/status`) |

Bảng route này trùng dữ liệu với bản đồ màn hình của tài liệu giao diện sau này (`docs/frontend/screen-map.md`) — bản đồ đó là nguồn chi tiết, bảng ở đây chỉ giữ ghép route ↔ module.

## 4. Ranh giới

Bốn luật, giữ đúng theo thiết kế mục 7.3 và theo hành vi code đang chạy:

1. **Controller chỉ ánh xạ.** Controller đọc `@Body`/`@Query`/`@Param`, gắn guard, gọi đúng một hàm service, trả nguyên kết quả. Ngoại lệ duy nhất hiện có: `RoomsController.reportRoom` chặn ADMIN ngay trong controller. Không thêm nghiệp vụ vào controller; chỗ đó nên chuyển xuống `RoomsService`.
2. **Service là nghiệp vụ.** Mọi quyết định (được đánh giá hay không, điểm gian lận ra trạng thái nào, giới hạn giá ±30%) nằm trong service. Guard (`AdminGuard`, `LandlordGuard`) chỉ chặn theo vai trò, không chứa nghiệp vụ.
3. **Prisma là đường CSDL duy nhất.** Không `$queryRaw`/`$executeRaw` trong `backend/src` (đã rà toàn bộ thư mục). Không nối thẳng PostgreSQL ở frontend, không SQL trong frontend.
4. **Frontend không giữ quy tắc.** Web chỉ hiển thị, đổi định dạng và gửi input. Giao diện có vài chỗ *lặp* quy tắc của backend (kiểm `user.role !== 'LANDLORD'` ở `/dashboard`, gửi `status` qua API, gửi `roomId` trong `analytics/geocode`) — chúng là điểm lệch, không phải khuôn mẫu mới. Khi backend từ chối, giao diện phải hiện lỗi của backend, không tự suy luận.

Không chia microservice. Một tiến trình Nest, một Prisma client. Lý do: một người bán, quy mô nhỏ, không có nhu cầu chạy riêng module nào; tách ra chỉ thêm độ trễ và hai chỗ triển khai. Đổi lại, module phải giữ ranh giới bằng luật import ở trên, không bằng mạng.

## 5. Lưu trữ ngoài PostgreSQL dùng bây giờ

Ba loại trạng thái "không nằm trong CSDL" đang tồn tại cần biết, vì chúng mất khi khởi động lại và không chia sẻ được khi chạy nhiều bản:

| Trạng thái | Ở đâu | Hệ quả |
|---|---|---|
| Bộ đệm văn bản AI (TTL 24 giờ) | `AiService.cache` (`Map` trong bộ nhớ) | Gọi lại sau restart tốn lượt Gemini; nhiều bản chạy thì mỗi bản một bộ đệm |
| Bộ đệm ước lượng giá | `PriceEstimatorService.aiEstimateCache` | Như trên |
| Danh sách socket đang nối | `ChatGateway.connectedUsers` | Một bản chạy thì đủ; thêm bản thứ hai thì tin nhắn chỉ tới đúng tiến trình |

Có **Redis trong README gốc** và trong danh sách tính năng, nhưng **không có trong code**: `backend/src` không import client Redis, `docker-compose.yml` chỉ dựng `postgres`. Chưa có gì chạy trên Redis. Bộ đệm thật đang nằm in-memory như bảng trên; dùng Redis thật là câu hỏi chờ chốt `LC-004` ở [docs/progress/pending/tech.md](../progress/pending/tech.md).

## 6. Dịch vụ ngoài

| Dịch vụ | Dùng cho | File |
|---|---|---|
| Cloudinary | Tải ảnh phòng, trả `secure_url` và `etag` làm `hash` | `backend/src/upload/upload.service.ts` |
| Google Gemini (`gemini-3-flash-preview`) | Phân tích cảm xúc đánh giá, điều chỉnh giá, gợi ý theo mùa; xoay vòng nhiều API key khi gặp lỗi 429 | `backend/src/analytics/ai.service.ts` |
| Google Identity | Đăng nhập Google trên web | `frontend/src/app/providers.tsx`, `POST /auth/google` |
| Nominatim (OpenStreetMap) | Đổi địa chỉ thành toạ độ, dự phòng khi Overpass lỗi | `backend/src/rooms/geocoding.service.ts`, `backend/src/analytics/geocoding.service.ts`, `backend/src/analytics/neighborhood.service.ts` |
| Overpass API | Tìm tiện ích trong bán kính quanh phòng (hai máy chủ dự phòng) | `backend/src/analytics/neighborhood.service.ts` |
| Gmail SMTP qua nodemailer | Gửi mã đặt lại mật khẩu 6 số, hiệu lực 10 phút | `backend/src/auth/mail.service.ts` |

Không có SendGrid. README gốc nhắc Google Maps cho bản đồ, nhưng code hiện tại dùng Leaflet + ô bản đồ `mt1.google.com` + Nominatim/Overpass, xem ADR-010.

## 7. Nợ kỹ thuật

> Số hiệu `ENG-` **chỉ cấp một nơi**: [docs/progress/todo/backend.md](../progress/todo/backend.md) mục 1. Bảng dưới là cùng các việc đó nhìn từ kiến trúc; không cấp số mới ở đây.

| Mã | Việc | Ảnh hưởng |
|---|---|---|
| `ENG-002` | Đồng bộ schema ↔ migration | Trạng thái `PENDING` và các cột thiếu có thể làm hỏng luồng thật; chi tiết ở [data-model.md](data-model.md) mục 4 và mã `API-001` |
| `ENG-010` | Chủ phòng đổi trạng thái qua API không có tác dụng | Ba nút ở `/dashboard` báo thành công nhưng không đổi gì |
| `API-003` | Gộp hàm tính lại `avgRating` | Hai bản sao ở `reviews` và `admin` |
| `ENG-001` | Tách `rooms.service.ts` (1.883 dòng) | Chạm trần 500 dòng, khó review |
| `ENG-009` | Phân quyền `Role` enum → năng lực (chờ `LC-001`) | Thêm vai trò phải sửa nhiều chỗ |
| `ENG-008` | Dựng `packages/` và workspace | Hiện chép kiểu dữ liệu tay giữa hai app |
| `ENG-006` | Bỏ mật khẩu CSDL khỏi `docker-compose.yml`, thêm `.env.example` | `POSTGRES_PASSWORD: 2004` nằm trong file được commit |
| `ENG-012` | `AiService` ném lỗi khi thiếu `GEMINI_API_KEY` trong hàm dựng | Thiếu khoá AI là cả backend không khởi động |

Khung ghim phiên bản chính xác (`^x.y.z` → `x.y.z`) **chưa có mã riêng**; ghi ở [tech-stack.md](../tech-stack.md) mục 6 và xin số mới ở `backend.md`/`frontend.md` khi bắt đầu làm.
