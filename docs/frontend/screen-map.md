# Bản đồ màn hình

> **Tóm tắt:** Bảng màn ↔ route Next.js ↔ module backend phục vụ ↔ mã `SCR-<MODULE>-NN`, lấy từ cây `frontend/src/app` và các controller trong `backend/src`. Có ghi chú màn nào đang thiếu (trang lỗi, trang 403) và màn nào thuộc roadmap chưa có.
> **Đọc khi:** Thêm màn mới, sửa route, cập nhật mục done của một màn, hoặc cần biết màn X gọi API nào.
> **Không cần đọc nếu:** Chỉ sửa service backend không chạm route.

Mã `SCR` cấp theo module, đánh tuần tự sẵn có; không đánh lại. Mã module theo [naming.md](../conventions/naming.md) mục 4. Quy ước giao diện ở [conventions.md](conventions.md).

## 1. Màn đang có

Cột "Trạng thái" chú thích file đã có nhãn `// SCR:` đầu chưa; đợt tài liệu này **không sửa** `frontend/src`, nên phần lớn còn thiếu nhãn (việc của `WEB-001` khi chạm màn).

| Mã | Màn | Route | Nhóm route | Module backend | Ghi chú |
|---|---|---|---|---|---|
| SCR-ROOM-01 | Trang chủ | `/` | `(main)` | `rooms` (`GET /rooms`, `GET /rooms/amenities`), `recommendation` (`GET /recommendations`, `/popular`) | dùng `src/lib/catalog/` (`WEB-008`) |
| SCR-ROOM-02 | Tìm phòng | `/rooms` | `(main)` | `rooms` (`GET /rooms` với bộ lọc giá/diện tích/quận/phường/tiện ích/sắp xếp, `nearSchoolId`/`schoolRadiusKm`, `workplaceLat`/`workplaceLng`/`maxCommute`, `GET /rooms/price-badges`), `analytics` (`GET /analytics/geocode`) | đã tách `_components/` (`WEB-002`, `WEB-008`, `commute-filter-block`, `rooms-result-list`); có **lọc theo trường** (`FR-SEARCH-002`), **lọc thời gian đi làm** (`FR-SEARCH-001`: dán link nơi làm → geocode → `maxCommute`), **huy hiệu giá trên mỗi thẻ** (`FR-PRICE-004`, `ENG-026`: một request batch cho cả trang) |
| SCR-ROOM-03 | Chi tiết phòng | `/rooms/[id]` | `(main)` | `rooms` (`GET /rooms/:id`), `reviews` (`GET /rooms/:roomId/reviews`, `/eligibility`, `GET/POST /reviews/:id/questions`, `POST /questions/:id/answers`), `analytics` (`GET /analytics/geocode`, `/neighborhood`, `/price-estimate`), `users` (`saved-rooms`) | **đã tách** (`WEB-002`): `_components/{room-summary,room-details,room-reviews-section,room-owner-card,room-mobile-action-bar}` (trang 501 → 343 dòng). Khối hỏi đáp `ReviewQaBlock` đã nối dưới mỗi đánh giá (`FR-REVIEW-011`) — chỉ người viết đánh giá hoặc chủ phòng thấy nút trả lời. Giá/điện/nước/cọc qua `formatMoney`, bản đồ ô `tile.openstreetmap.org` (`WEB-005`, `WEB-006`) |
| SCR-ROOM-04 | Đăng tin | `/post` | `(main)` | `rooms` (`POST /rooms`, `POST /rooms/draft-from-images`), `upload` (`POST /upload/images`), `analytics` (`GET /analytics/price-estimate`, `/geocode`) | **đã tách** (`WEB-002`): `_components/{step-indicator,step-basics,step-description,step-images,step-preview,post-tips-panel,draft-from-images-panel}` + danh mục `src/lib/catalog/room-form.ts`. Bước 3 có khối "Soạn từ ảnh" (`FR-ROOM-012`): máy trả bản nháp, chủ phòng sửa và tự bấm đăng (`BR-ROOM-013`/`ADR-012`); giá/cọc/địa chỉ do người tự điền (`BR-ROOM-014`); câu "ảnh gửi Google" hiện nguyên văn từ BE (`BR-DATA-011`). Xem trước bản đồ dùng `tile.openstreetmap.org` (`WEB-005`) |
| SCR-ROOM-05 | Sửa tin | `/post/[id]` | `(main)` | `rooms` (`GET /rooms/:id`, `PUT /rooms/:id`, `POST /rooms/draft-from-images`), `upload` (`POST /upload/images`) | **đã tách** (`WEB-002`): `_components/{edit-step-basics,edit-step-images,edit-step-preview,edit-tips-panel,edit-form-types}` + dùng lại `step-indicator`/`step-description`/`draft-from-images-panel` của `/post` (trang 748 → 395 dòng). Bước 3 có khối "Soạn từ ảnh" như `/post`; ảnh cũ **không** tải lên lại (giữ `contentHash`, `BR-FRAUD-011`). Chủ không tự đổi trạng thái qua route này (`BR-ROOM-004`). Ngày qua `src/lib/time-format.ts` (`WEB-006`) |
| SCR-ROOM-06 | Bảng điều khiển chủ phòng | `/dashboard` | `(main)` | `rooms` (`GET /rooms/my-rooms`, `PUT /rooms/:id`, `GET/POST /rooms/:id/meter-readings`), `chat` (`GET /chat/conversations`) | có menu "Ghi chỉ số điện nước" mở bảng nhập chỉ số tháng (`FR-LEASE-003`); nút đổi trạng thái đã hoạt động (`ENG-010`) |
| SCR-CHAT-01 | Hộp thư và cửa sổ chat | `/chat` | `(main)` | `chat` (REST `/chat/*` + Socket.io namespace `chat`) | 406 dòng, đã tách `_components/chat-area.tsx` (`WEB-002`); giờ qua `formatTime`/`formatDateTime` (`WEB-006`) |
| SCR-USER-01 | Trang cá nhân | `/profile` | `(main)` | `users` (`GET/PUT/DELETE /users/me`, saved-rooms), `notifications`, `auth` (`change-password`, `GET /auth/verification/status`, `POST /auth/verification/request`, `/confirm`), `disputes`, `saved-searches` | 7 tab: hồ sơ, bảo mật, thông báo, phòng đã lưu, bộ lọc đã lưu, **xác minh** (`ENG-039`: gửi mã + nhập mã, nâng hạn mức 3→10), khiếu nại (`SCR-USER-03`) |
| SCR-AUTH-01 | Đăng nhập | `/login` | `(auth)` | `auth` (`POST /auth/login`, `/google`) | chuyển `ADMIN` sang `/admin/dashboard` |
| SCR-AUTH-02 | Đăng ký | `/register` | `(auth)` | `auth` (`POST /auth/register`) | chọn vai trò `RENTER`/`LANDLORD` ngay khi đăng ký |
| SCR-AUTH-03 | Quên mật khẩu | `/forgot-password` | `(auth)` | `auth` (`POST /auth/forgot-password`, `/verify-reset-code`, `/reset-password`) | ba bước trong một màn |
| SCR-ADMIN-01 | Số liệu quản trị | `/admin/dashboard` | `(admin)` | `admin` (`GET /admin/stats`, `GET /admin/rooms?status=PENDING`) | |
| SCR-ADMIN-02 | Quản lý người dùng | `/admin/users` | `(admin)` | `admin` (`GET /admin/users`, `PUT /admin/users/:id/ban`, `/verify`) | |
| SCR-ADMIN-03 | Quản lý tin đăng | `/admin/rooms` | `(admin)` | `admin` (`GET /admin/rooms`, `PUT /admin/rooms/:id/status`, `GET /admin/rooms/:id/fraud`, `DELETE /admin/rooms/:id`) | 366 dòng, lớn nhất trong `(admin)` |
| SCR-ADMIN-04 | Kiểm duyệt đánh giá | `/admin/reviews` | `(admin)` | `admin` (`GET /admin/reviews`, `GET /admin/reviews/:id/fraud`, `PUT /admin/reviews/:id/status`, `DELETE`) | |
| SCR-ADMIN-05 | Xử lý báo cáo | `/admin/reports` | `(admin)` | `admin` (`GET /admin/reports`, `PUT /admin/reports/:id/status`, `PUT /admin/rooms/:id/status`) | |
| SCR-ADMIN-07 | Duyệt hỏi đáp dưới đánh giá | `/admin/qa` | `(admin)` | `reviews` (`GET /reviews/queue`, `PUT /questions/:id/moderate`, `PUT /answers/:id/moderate`) | **đã có** (`BR-ADMIN-007`): gộp câu hỏi + câu trả lời thành một hàng duyệt, lọc theo trạng thái, mỗi dòng kèm ngữ cảnh (đánh giá gốc, tin, câu hỏi được trả lời), nút Duyệt/Từ chối. Trước đây **không có route liệt kê** nên câu hỏi nằm `PENDING` vĩnh viễn và không ai thấy câu trả lời. |
| SCR-ADMIN-06 | Hàng chờ khiếu nại + SLA | `/admin/complaints` | `(admin)` | `disputes` (`GET /admin/disputes`, `PUT /admin/disputes/:id/review`, `PUT /admin/disputes/:id/resolve`) | **đã có** (`FR-TRUST-001`): lọc theo trạng thái + "chỉ việc quá hạn", cờ quá hạn **do backend tính** kèm số giờ (`BR-TRUST-007`), nhật ký `dispute_events`, form kết luận bắt buộc lý do ≥ 20 ký tự + căn cứ (`BR-TRUST-008`), không có nút xoá (`BR-TRUST-009`), **phân trang 20 dòng/trang** (backend lọc `overdue` bằng CSDL nên số dòng mỗi trang đúng). Có mục menu "Khiếu nại". |

## 2. Layout, màn thiếu và màn đề xuất

| Mã | Loại | Nội dung | Trạng thái |
|---|---|---|---|
| SCR-COMMON-01 | Layout gốc | `src/app/layout.tsx` (font, providers, theme) | có |
| SCR-COMMON-02 | Layout người dùng | `src/app/(main)/layout.tsx` (Header, Footer) | có |
| SCR-COMMON-03 | Layout quản trị | `src/app/(admin)/layout.tsx` (chặn `ADMIN`) | có |
| SCR-COMMON-04 | Trang lỗi và trang 404 | `error.tsx`, `not-found.tsx`, `loading.tsx` ở gốc `src/app` | có (`WEB-004`, `PIT-210`) |
| SCR-COMMON-05 | Trang 403 | `/forbidden` | có (`WEB-004`): trang riêng nói rõ "không có quyền" + nút về trang chủ / đăng nhập tài khoản khác. `(admin)/layout.tsx` đẩy vào đây thay vì về trang chủ. |
| SCR-ROOM-07 | Cây sổ xác minh | `/rooms/[id]` khối "đã thuê" | đề xuất đợt 1 (`FR-TRUST-002`) |
| SCR-DASH-01 | Hàng chờ xác nhận đã thuê của chủ phòng | `/dashboard` | đề xuất đợt 1 (`FR-TRUST-002`) |
| SCR-USER-02 | Uy tín chủ phòng | khối trên `/rooms/[id]` | `(main)` | `trust` (`GET /users/:id/trust`) | **đã có** (`FR-TRUST-003`): khối `LandlordTrustBlock` cạnh thẻ chủ phòng — điểm 0–100 + 3 mức, số đánh giá đã xác thực, ngày tính, và **danh sách thành phần kèm trọng số** (`BR-TRUST-004`: công thức công khai). Dưới 3 mẫu thì **không hiện số**, chỉ nói lý do (`BR-TRUST-006`). |
| SCR-USER-03 | Mở và theo dõi khiếu nại | `/profile?tab=disputes` | `(main)` | `disputes` (`POST /disputes`, `GET /disputes/mine`) | **đã có** (`FR-TRUST-001`): khối `MyDisputes` — form mở khiếu nại (loại, mô tả ≥ 30 ký tự, link bằng chứng bắt buộc), danh sách khiếu nại của mình kèm trạng thái, hạn xử lý, cờ quá hạn **do backend tính** (`BR-TRUST-007`) và kết luận. Chặn sớm mô tả ngắn / thiếu bằng chứng ở web, backend vẫn là nơi quyết (`BR-TRUST-008`). Không có nút xoá (`BR-TRUST-009`). |
| SCR-ROOM-08 | Chi phí mỗi tháng | khối trên `/rooms/[id]` | `(main)` | `rooms` (`GET /rooms/:id/cost-breakdown`, `PUT /rooms/:id/costs`) | **đã có** (`FR-MONEY-001`): `RoomCostBreakdown` hiện **khoảng** 3 mức + giả định + đơn vị từng khoản + phí một lần tách riêng + cảnh báo khoản tin chưa khai; có nút đổi số người. Form khai khoản cho chủ phòng đã có (`RoomCostForm`): `ONE_TIME` chỉ mở cho khoản `OTHER` (`BR-MONEY-008`), tiền gửi dạng chuỗi thập phân. |
| SCR-ROOM-10 | Gần trường | khối trên `/rooms/[id]`, lọc trên `/rooms` | `(main)` | `rooms` (`GET /rooms` với `nearSchoolId`/`schoolRadiusKm`), `analytics` (`GET /analytics/schools`) | **đã có** (`FR-SEARCH-002`, `ENG-033`): lọc `nearSchoolId` trên `GET /rooms` trả tin trong bán kính (mặc định 3 km, tối đa 20 km) kèm `nearSchool.distanceKm`. Web: mỗi trường trong `NearbySchoolsBlock` là link `/rooms?nearSchoolId=…` — đây là **đường duy nhất** để lấy `osmId`, vì nó không hiện ở chỗ nào khác; `/rooms` đọc tham số đó và hiện nút "Bỏ lọc trường". |
| SCR-ANALYTICS-04 | Mặt bằng giá và điện nước theo quận | `/prices/[district]` | `(main)` | `analytics` (`GET /analytics/utility-benchmark`) | **đã có** (`FR-MONEY-003`): hai thẻ điện/nước với số trung vị, khoảng phổ biến, số hộ, kỳ, ngày tính; ô **tự kiểm đơn giá của bạn**; dưới 30 hộ thì **không công bố số** mà nói rõ lý do (`BR-MONEY-011`). Trang công khai — không cần đăng nhập, vì người đang tìm phòng cần thấy số trước khi liên hệ. Lối vào: link "Xem mặt bằng cả quận" trong khối chi phí ở `/rooms/[id]`. |
| SCR-MONEY-01 | Hợp đồng thuê | `/lease/[contractId]` | `(main)` | `lease` (`GET /lease`, `GET /lease/:id`, `POST /lease`, `POST /lease/:id/sign`, `POST /lease/:id/amendments`, `GET /lease/:id/pdf`) | **đã có** (`FR-LEASE-001`): xem các bên, phòng, thời hạn, tiền, điều khoản, phụ lục; xác nhận ký; tải PDF. Chưa có màn tạo hợp đồng (hiện tạo qua API). |
| SCR-MONEY-02 | Ghi nhận cọc | `/lease/[contractId]` | đề xuất đợt 2 (`FR-MONEY-006`) |
| SCR-MONEY-03 | Biên bản nhận phòng | khối trên `/lease/[contractId]` | `(main)` | `lease` (`GET/POST /lease/:id/move-in`, `PUT /lease/move-in/:id/confirm`), `upload` (`POST /upload/images`) | **đã có** (`FR-LEASE-002`): khối `MoveInReportBlock` — từng khu vực + tình trạng + số ảnh, chỉ số đầu kỳ, nút xác nhận của mỗi bên; form **tạo** `MoveInCreateForm` (chỉ chủ phòng) **tải ảnh trực tiếp** qua `ImageUploader` khi có hư hỏng (`BR-LEASE-009`) — trước đây bắt dán link, mà người dùng thật giữ ảnh trong điện thoại. |
| SCR-MONEY-04 | Hoá đơn điện nước | `/lease/[contractId]` (khối trong trang) | `(main)` | `lease` (`GET/POST /lease/:id/invoices`, `POST /lease/invoices/:id/confirm`) | **đã có** (`FR-LEASE-003`): khối `InvoiceList` trong trang hợp đồng — mỗi hoá đơn có tháng, tiền điện/nước/tổng và nút "Đã đối chiếu". Chưa có màn lập hoá đơn (lập qua API). |
| SCR-MONEY-05 | Tất toán trả phòng | khối trên `/lease/[contractId]` | `(main)` | `lease` (`GET/POST /lease/:id/settlement`, `PUT /lease/settlements/:id/confirm`) | **đã có** (`FR-LEASE-005`): khối `SettlementBlock` — cọc, nợ, hư hỏng, số trả lại (không bao giờ âm), cảnh báo phần còn nợ, nút xác nhận của mỗi bên; form **lập** `SettlementCreateForm` (chỉ chủ phòng) **chặn khi chưa có biên bản nhận phòng đã hai bên xác nhận** (`BR-LEASE-005`). |
| SCR-LEASE-01 | Phiếu sửa chữa | khối trên `/lease/[contractId]` | `(main)` | `lease` (`GET/POST /lease/:id/tickets`, `PUT /lease/tickets/:id/status`, `GET /tickets/mine`), `upload` (`POST /upload/images`) | **đã có** (`FR-LEASE-004`): khối `TicketList` — mở phiếu, cảnh báo hạn 24 giờ khi chọn mức khẩn, cờ quá hạn, nút theo vai, **tải ảnh hiện trạng trực tiếp** (`BR-LEASE-009`) và **xem trước ảnh trong phiếu đã gửi**. Hàng chờ của chủ nằm ở `SCR-DASH-02`. |
| SCR-DASH-02 | Hàng chờ phiếu sửa chữa của chủ | `/dashboard` | `(main)` | `lease` (`GET /tickets/mine`) | **đã có** (`FR-LEASE-004`): khối `TicketQueueBlock` — gom phiếu còn cần chủ xử lý (`OPEN`/`ACKED`/`IN_PROGRESS`/`DISPUTED`) về một chỗ, cờ quá hạn **do backend tính** kèm số giờ, nút sang trang hợp đồng. Trước đây chủ phải mở từng hợp đồng mới biết có phiếu khẩn quá hạn. |
| SCR-REC-03 | Ghép người ở ghép | `/roommates` | `(main)` | `recommendation` (`GET/PUT /roommates/profile`, `GET /roommates/suggestions`, `POST /roommates/interest`, `GET/POST /roommates/blocks`, `DELETE /roommates/blocks/:id`) | **đã có** (`FR-REC-007`): form hồ sơ, danh sách gợi ý kèm `%` phù hợp và lý do **chung** (không lộ dữ liệu nhạy cảm — `BR-DATA-010`), nút "Quan tâm" và **nút "Chặn"** (`BR-REC-002`), khối "Người đã chặn" có nút bỏ chặn, **checkbox lọc giới tính** (mặc định tắt). Chưa nối chat sau khi ghép. |
| SCR-ROOM-09 | So sánh phòng | `/compare?ids=` | `(main)` | `rooms` (`GET /rooms/compare`) | **đã có** (`FR-REC-009`): bảng so giá/cọc/tổng tháng/diện tích/tầng/đánh giá/đi làm/tiện nghi; báo rõ phòng không còn (`BR-REC-005`). **Đã có nút chọn trên `/rooms`** (`ENG-034`): mỗi thẻ có nút "So sánh"/"Đang so sánh", thanh dưới hiện `n/4` + nút mở bảng, lựa chọn giữ ở `localStorage` để đi xem chi tiết rồi quay lại vẫn còn. Chưa đánh dấu ô tốt nhất. |

Mã `SCR-…` của màn đề xuất chỉ có hiệu lực khi tính năng vào code; đợt nào làm thì đổi thành màn thật trong bảng mục 1 cùng commit.

## 3. Ghép route ↔ API ↔ bảng dữ liệu

| Nhóm route | API chủ yếu | Bảng Prisma chạm |
|---|---|---|
| `/`, `/rooms`, `/rooms/[id]` | `GET /rooms`, `GET /rooms/:id`, `GET /recommendations` | `rooms`, `room_images`, `amenities`, `room_amenities` |
| `/rooms/[id]` (khối đánh giá) | `GET /rooms/:roomId/reviews`, `POST /rooms/:roomId/reviews`, `GET/POST /reviews/:id/questions`, `POST /questions/:id/answers` | `reviews`, `review_questions`, `review_answers`, `rooms` (cập nhật `avgRating`) |
| `/post`, `/post/[id]` | `POST/PUT /rooms`, `POST /rooms/draft-from-images`, `POST /upload/images` | `rooms`, `room_images`, `room_amenities` (soạn nháp **không** ghi bảng nào) |
| `/chat` | `/chat/conversations*` + Socket.io | `conversations`, `messages`, `conversation_reads` |
| `/lease/[contractId]` | `GET /lease/:id`, `/invoices`, `/move-in`, `/settlement`, `/tickets` | `leases`, `lease_amendments`, `utility_invoices`, `move_in_reports`, `move_in_items`, `lease_settlements`, `maintenance_tickets`, `ticket_events` |
| `/dashboard` | `GET /rooms/my-rooms`, `/tickets/mine` | `rooms`, `reviews`, `maintenance_tickets` |
| `/admin/complaints` | `/admin/disputes*` | `disputes`, `dispute_events` |
| `/profile` | `/users/me`, `saved-rooms`, `/notifications`, `/disputes/mine` | `users`, `saved_rooms`, `notifications`, `notification_preferences`, `disputes`, `saved_searches` |
| `/login`, `/register`, `/forgot-password` | `/auth/*` | `users`, `password_reset_codes` |
| `/admin/*` | `/admin/*` | tất cả + `reports` |

## 4. Quy ước

- Đầu mỗi `page.tsx` có `// SCR:<MODULE>-NN` và `// REQ: <BR/FR/ADR>` (luật ở [frontend/AGENTS.md](../../frontend/AGENTS.md)).
- Màn mới: cấp mã trong bảng mục 1 **trước** khi code; mã không đánh lại dù màn bị đổi tên.
- Tên file bảng không chứa dấu ngoặc của route group: `/rooms/[id]` viết trong backtick, không thành link.
