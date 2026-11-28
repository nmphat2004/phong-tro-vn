# Sổ quyết định kiến trúc (ADR)

> **Tóm tắt:** Mỗi quyết định có mã `ADR-NNN` (`ADR-001…ADR-019`), một câu quyết định, lý do, trạng thái (`Đã chốt` hoặc `Chờ chốt`) và ảnh hưởng. ADR-001 đến ADR-006 do chủ dự án chốt trong thiết kế bộ tài liệu; ADR-007 trở đi suy ra từ code hoặc chốt theo `LC-001…LC-012`. Mục cuối lưu vết các câu hỏi đã chốt (`LC-` cấp ở `docs/progress/pending/`).
> **Đọc khi:** Sắp đổi kiến trúc, thêm phụ thuộc, đổi mô hình quyền, hoặc không hiểu vì sao code làm theo một cách.
> **Không cần đọc nếu:** Chỉ sửa một màn hình hoặc một hàm theo đúng khuôn đã có.

Nguồn chốt ADR-001…ADR-006: `C:\NEO-platform\docs\superpowers\specs\2026-11-23-phong-tro-vn-docs-design.md` mục 6. ADR-007 trở đi: suy từ code, đường dẫn file ghi kèm.

Cách đánh số: không tái sử dụng mã; ADR bị thay thì giữ mục, đổi trạng thái thành `Đã thay bởi ADR-NNN`. ADR mới dùng số tiếp theo.

## ADR-001 — Giữ `frontend/` + `backend/`, thêm `packages/` dần

- **Trạng thái:** Đã chốt
- **Quyết định:** Không đổi cấu trúc sang `apps/`. Hai app giữ nguyên vị trí ở gốc repo; `packages/` tạo sau, rỗng lúc đầu, chỉ nhận kiểu TypeScript và cấu hình dùng chung khi thật cần.
- **Lý do:** Xáo trộn thư mục làm hỏng đường dẫn trong hai app đang chạy.
- **Ảnh hưởng:** `packages/` giữ khung (`AGENTS.md`, `README.md`) và liên kết vào hai app qua `npm` `file:` dependency (`LC-002` đã chốt, việc `ENG-008` ở [docs/progress/todo/backend.md](../progress/todo/backend.md)). Hai app vẫn giữ nguyên vị trí.

## ADR-002 — Bộ tài liệu đầy đủ theo khuôn NEO, nguồn sự thật là ADR + đặc tả tự viết

- **Trạng thái:** Đã chốt
- **Quyết định:** Dùng đủ cấu trúc tài liệu của NEO (luật agent, sổ lỗi, tiến độ, đề xuất, tài liệu miền), nhưng nội dung lấy từ ADR và đặc tả viết tay, không giả lập SRS. `docs/` là nguồn sự thật cho agent và đội ngũ; `README.md` gốc chỉ giới thiệu sản phẩm và trỏ sang `docs/` (`DOC-003`, `DOC-006`).
- **Lý do:** Dự án không có SRS; bê nguyên khuôn NEO mà chép mã FR/LC giả sẽ sinh mã chết.
- **Ảnh hưởng:** Mọi tài liệu dùng mã `ADR-NNN`, `LC-NNN`, `BR-<MODULE>-NNN`, `ENG-00x`, `SCR-<MODULE>-NN`. Không có nguồn nào khác đặt mã. Riêng `ENG-` và `LC-` cấp ở `docs/progress/`, xem mục "Cách dùng" của [docs/README.md](../README.md).

## ADR-003 — Bộ mã truy vết riêng

- **Trạng thái:** Đã chốt
- **Quyết định:** Mã nghiệp vụ `BR-<MODULE>-NNN` (module: `ROOM`, `REVIEW`, `CHAT`, `FRAUD`, `PRICE`, `USER`, `ADMIN`, `MONEY`, `LEASE`, `DATA`, `TRUST`, `SEARCH`; dự phòng `NOTIF`, `UPLOAD`, `RECO`), nghiệm thu `AC-<MODULE>-NNN`, màn `SCR-<MODULE>-NN`, quyết định `ADR-NNN`, câu hỏi `LC-NNN`, việc kỹ thuật `ENG-00x`.
- **Lý do:** Không giả lập mã SRS; tiền tố module đủ dài để không trùng và đọc được.
- **Ảnh hưởng:** Mã cấp tuần tự trong từng module, không tái sử dụng số đã cấp kể cả khi dòng bị bỏ. Danh sách mã đang dùng ở [business-rules.md](../business-rules.md).

## ADR-004 — Tài liệu ở `docs/`, `AGENTS.md` ở gốc repo

- **Trạng thái:** Đã chốt
- **Quyết định:** Toàn bộ tài liệu trong `D:\vscode\phong-tro-vn\docs\`; `AGENTS.md` gốc cùng `backend/AGENTS.md`, `frontend/AGENTS.md`, `packages/AGENTS.md`.
- **Lý do:** Một nơi đọc cho người và agent; file luật nằm cạnh code nó chi phối.
- **Ảnh hưởng:** Link trong `docs/` là tương đối giữa các file trong `docs/`; link tới code dùng đường dẫn từ gốc `docs/` (`../backend/src/...`).

## ADR-005 — Tài liệu tiếng Việt có dấu; code comment tiếng Việt

- **Trạng thái:** Đã chốt
- **Quyết định:** Tài liệu, tên màn và thông báo cho người dùng viết tiếng Việt có dấu. Code giữ comment tiếng Việt như hiện có; định danh (biến, hàm, cột) tiếng Anh.
- **Lý do:** Đội đọc tiếng Việt; mã nguồn dùng tiếng Anh để không lệch dấu khi pipe qua công cụ.
- **Ảnh hưởng:** Trên PowerShell 5.1 không pipe chuỗi tiếng Việt qua shell; ghi file bằng công cụ ghi file.

## ADR-006 — Giữ `npm` ở hai app và liên kết `packages/*` bằng `file:` dependency

- **Trạng thái:** Đã chốt (`LC-002`)
- **Quyết định:** `frontend/` và `backend/` tiếp tục dùng `npm` với `package-lock.json` riêng; liên kết `packages/*` bằng `file:` dependency (`"file:../packages/..."`) thay vì dựng `pnpm` workspace.
- **Lý do:** Giữ nguyên CI hiện có (`.github/workflows/ci.yml` cache `npm` theo hai `package-lock.json`), tránh tạo lockfile thứ ba cho hai app.
- **Ảnh hưởng:** Không tạo `pnpm-workspace.yaml`; mọi lệnh cài đặt ở hai app dùng `npm ci`/`npm install` (`ENG-008`).

## ADR-007 — Dùng Prisma thay SQL thuần

- **Trạng thái:** Đã chốt
- **Quyết định:** Mọi truy vấn đi qua `PrismaService`; không `$queryRaw`/`$executeRaw` trong `backend/src`. Tìm kiếm, lọc, sắp xếp dựng bằng API của Prisma.
- **Lý do:** Đã chạy toàn bộ backend theo Prisma (`backend/src/prisma/prisma.service.ts`); kiểu dữ liệu sinh tự động, migration do Prisma quản lý. Đổi sang SQL thuần đòi viết lại toàn bộ, không có lợi ích tương xứng ở quy mô này.
- **Ảnh hưởng:** Một số biểu thức không dùng được Prisma (ví dụ chấm điểm gian lận cần đếm theo cửa sổ thời gian) phải gom trong bộ nhớ, xem `fake-review.service.ts`. Giá trị tiền trả về dạng `Prisma.Decimal` — phải chuyển sang chuỗi ở biên, không ép `Number` khi tính tiền.

## ADR-008 — Xác thực bằng JWT access + refresh, lưu ở localStorage

- **Trạng thái:** Đã chốt (xem thêm `ADR-009`)
- **Quyết định:** Access token 15 phút, refresh token 7 ngày, ký cùng `JWT_SECRET`/`JWT_REFRESH_SECRET`, payload `{ sub, email, role }`. Socket.io dùng lại access token. Web lưu cả hai token trong `localStorage`.
- **Lý do:** Đã chạy: `backend/src/auth/auth.service.ts` `generateTokens`, `backend/src/auth/strategies/jwt.strategy.ts`, `frontend/src/lib/axios.ts` (interceptor tự gọi `POST /auth/refresh` một lần cho cả hàng đợi), `frontend/src/stores/auth.store.ts`.
- **Ảnh hưởng:** Vai trò nằm trong token, nên đổi vai trò chỉ có hiệu lực sau khi token hết hạn hoặc xoay vòng (tối đa 15 phút). Không có danh sách thu hồi: đăng xuất chỉ xoá token ở trình duyệt. Rủi ro XSS và kế hoạch nâng cấp sang cookie ghi ở `ADR-009`.

## ADR-009 — Lưu token ở `localStorage` cho các đợt hiện tại; tách chuyển cookie `HttpOnly` trước mở công khai

- **Trạng thái:** Đã chốt (giữ Bearer cho đợt hiện tại; chuyển cookie `HttpOnly` là việc riêng trước mở công khai)
- **Quyết định:** Giữ `localStorage` + `Authorization: Bearer` + Socket.io `handshake.auth.token` xuyên suốt các đợt hoàn thiện sản phẩm hiện tại (M1–M6) để đồng bộ kiến trúc REST/WS đang chạy; tách việc chuyển sang cookie `HttpOnly` + `SameSite=Lax` và bảng `refresh_tokens` (`PIT-405`, `PIT-406`) thành một hạng mục bảo mật riêng trước khi mở công khai rộng rãi.
- **Lý do:** Toàn bộ interceptor axios, `auth.store.ts` và `useSocket.ts` đang dựa vào Bearer token, và code hiện tại không render HTML người dùng gửi (`dangerouslySetInnerHTML` chỉ dùng cho script theme trong `layout.tsx`). Giữ luồng ổn định cho phép hoàn thiện tính năng cốt lõi trước khi đổi cơ chế phiên hai đầu.
- **Ảnh hưởng:** Khi thực hiện việc chuyển đổi bảo mật trước mở công khai sẽ chạm `frontend/src/lib/axios.ts`, `frontend/src/stores/auth.store.ts`, `frontend/src/hooks/useSocket.ts`, `backend/src/auth/*`, `backend/src/main.ts` (`enableCors`).

## ADR-010 — Bản đồ: Leaflet + OpenStreetMap tiles + Nominatim/Overpass

- **Trạng thái:** Đã chốt (`LC-003`)
- **Quyết định:** Hiển thị bản đồ bằng Leaflet với nguồn ô bản đồ `tile.openstreetmap.org` (kèm ghi nhận `© OpenStreetMap contributors`), không dùng `mt1.google.com` hay Google Maps JS SDK; geocode bằng Nominatim và tìm tiện ích quanh bằng Overpass API. Phương án nhà cung cấp trả phí (MapTiler/Goong/Google) chỉ xét khi vượt ~50.000 lượt/ngày hoặc cần routing.
- **Lý do:** Code hiện tại là Leaflet (`frontend/src/components/room/room-map.tsx` dùng `react-leaflet`), backend gọi `nominatim.openstreetmap.org` và `overpass-api.de`/`overpass.kumi.systems` (`analytics/geocoding.service.ts`, `analytics/neighborhood.service.ts`). Dùng `mt1.google.com` ngoài SDK vi phạm điều khoản Google.
- **Ảnh hưởng:** Cập nhật URL ô bản đồ sang `tile.openstreetmap.org` ở `WEB-005`; gắn `User-Agent` chuẩn cho Nominatim theo chính sách OSM (xem `ADR-015`).

## ADR-011 — Phân quyền theo năng lực (`User.capabilities`), giữ `Role` làm nhãn hiển thị

- **Trạng thái:** Đã chốt hướng chuyển đổi (`LC-001`)
- **Quyết định hiện tại & hướng chuyển:** Chuyển từ kiểm `Role` enum (`ADMIN`, `LANDLORD`, `RENTER`) sang mô hình năng lực (`User.capabilities String[]` như `room.create`, `review.moderate`, `user.ban`, `room.report.read`) triển khai đồng bộ ở backend (`ENG-009`) và helper `can()` trên web (`WEB-007`). `Role` giữ lại làm nhãn hiển thị và mặc định cấp tập năng lực ban đầu; cấm thêm nhánh rẽ `role ===` mới.
- **Lý do:** Một người vừa là chủ phòng vừa là người thuê hoặc thêm vai trò mới (`MODERATOR`, `BROKER`) không thể xử lý gọn nếu chỉ có enum đơn trị.
- **Ảnh hưởng:** Thay toàn bộ rẽ nhánh vai trò trong `auth/guards/`, `rooms.controller.ts`, `reviews.service.ts`, `admin.service.ts` (`ENG-009`) và 12 điểm kiểm `user.role` ở web (`WEB-007`).

## ADR-012 — Phát hiện gian lận bằng bộ luật điểm, không dùng học máy

- **Trạng thái:** Đã chốt (theo code)
- **Quyết định:** Hai bộ luật cộng điểm, mỗi luật một trọng số cố định, tổng chặn ở 100. Ngưỡng chung: `< 60` duyệt, `60–79` gắn cờ, `≥ 80` từ chối.
- **Lý do:** Đã chạy ở `backend/src/fraud/fake-listing.service.ts` (6 luật) và `backend/src/fraud/fake-review.service.ts` (8 luật). Luật đọc được, giải thích được cho chủ phòng, không cần dữ liệu gán nhãn. Chi tiết trọng số ở [business-rules.md](../business-rules.md) nhóm FRAUD.
- **Ảnh hưởng:** Tin đăng thật bị phạt oan thì chủ thấy lý do nhưng không biết trọng số. Hai bộ luật có tham số viết cứng trong code: đổi phải sửa code và triển khai lại (chưa có bảng cấu hình). Bộ luật đánh giá có một tham số sai chiều: nội dung trống bị phạt 10, ngắn dưới 15 ký tự bị phạt 15 — bình luận rỗng nhẹ hơn bình luận ngắn; xem `BR-FRAUD-006`.

## ADR-013 — Ước lượng giá bằng hồi quy tuyến tính, AI chỉ điều chỉnh

- **Trạng thái:** Đã chốt (theo code)
- **Quyết định:** Chạy OLS đa biến trên mẫu phòng cùng quận và cùng loại; dưới 5 mẫu thì dùng bộ hệ số mặc định theo loại phòng. Kết quả chặn trong 500.000–50.000.000 đồng. Khi đủ ≥ 5 mẫu, AI Gemini chỉ được điều chỉnh trong ±30% và có trọng số 20/30/50% tuỳ số mẫu và việc có khớp quận hay không.
- **Lý do:** Đã chạy ở `backend/src/analytics/price-estimator.service.ts`. Số liệu nội bộ là nguồn; AI không được lấn át vì dễ bịa giá.
- **Ảnh hưởng:** Ước lượng là gợi ý hiển thị, không ghi vào `Room.price`. Khi thiếu mẫu, AI nhận **toàn quyền** đặt giá (`method = 'ai'`) mà vẫn chỉ chịu chặn biên 500.000–50.000.000, không có trần ±30% — đây là lỗ về nguyên tắc N5 (hệ thống không tự quyết thay người), xem `BR-PRICE-004`. Không có test hồi quy nào cho hàm giải hệ.

## ADR-014 — Mô hình dữ liệu một CSDL, không multi-tenant

- **Trạng thái:** Đã chốt
- **Quyết định:** Một CSDL `phong_tro_vn`, một schema `public`, không cột `tenant_id`, không Row Level Security. Cách ly dữ liệu bằng điều kiện trong truy vấn service.
- **Lý do:** Một người bán, một tập người dùng. Thêm multi-tenant lúc này là phức tạp vô ích.
- **Ảnh hưởng:** Mọi chỗ thiếu điều kiện `ownerId`/`userId` là lỗ hổng trực tiếp. Ngoài ra đã chốt: (1) ẩn mềm `Room` (`RoomStatus.HIDDEN` + `deletedAt`, `LC-011`, `API-007`, `BR-ROOM-008`) giữ chứng từ tới hết hạn `LC-010`; (2) chuyển `Room.type`, `Report.status`, `Notification.type`, `Review.sentiment` sang Prisma enum (`API-002`); (3) số điện thoại chủ phòng chỉ mở qua nút "Hiện số" cho người đăng nhập có lưu vết/chống thu thập tự động, không trả trần trong payload công khai (`BR-DATA-004`, `PIT-413`).

## ADR-015 — Giữ Cloudinary, Gemini, OSM; đệm trong bộ nhớ và gắn `User-Agent`

- **Trạng thái:** Đã chốt
- **Quyết định:** Tiếp tục dùng Cloudinary, Google Gemini và Nominatim/Overpass; chưa dựng hàng đợi hoặc Redis đệm (`LC-004`, `ADR-017`), giữ bộ đệm `Map` trong bộ nhớ (TTL 24 giờ) + xoay vòng API key Gemini, và bắt buộc gắn `User-Agent` chuẩn cho Nominatim theo chính sách OSM.
- **Lý do:** Đổi sang S3/MinIO hoặc nhà cung cấp AI khác tốn chi phí lớn không tương xứng ở giai đoạn hiện tại; đo lượt gọi thực tế trước khi thêm hàng đợi.
- **Ảnh hưởng:** `AiService` xoay vòng key và không chặn khởi động nếu thiếu key (`BR-DATA-005`); Overpass giữ hai máy chủ dự phòng; `GeocodingService` bổ sung header `User-Agent` chuẩn.

## ADR-016 — Lộ trình test tự động

- **Trạng thái:** Đã chốt lộ trình (`ENG-003`, `WEB-003`)
- **Quyết định:** Bổ sung test tự động theo thứ tự ưu tiên: hoàn thành test đơn vị cho `reviews`, `fraud`, `price-estimator` trước (24 test đầu tiên đã có), sau đó phủ các module backend còn lại (`ENG-003`), E2E API (`backend/test/*.e2e-spec.ts`) và Playwright cho web (`WEB-003`).
- **Lý do:** Bộ luật gian lận, ước lượng giá và điều kiện đánh giá là chỗ sai gây thiệt hại trực tiếp cho người thuê và chủ phòng.
- **Ảnh hưởng:** Mọi dòng `BR-*` trong [business-rules.md](../business-rules.md) khi triển khai mới hoặc sửa nợ đều phải kèm test mang mã `AC-<MODULE>-NNN` hoặc `BR-<MODULE>-NNN`.

## ADR-017 — Không dùng Redis ở giai đoạn hiện tại (`LC-004`)

- **Trạng thái:** Đã chốt (`LC-004`)
- **Quyết định:** Chưa cài và không khai Redis trong stack, `docker-compose.yml` hay `.env.example`; giữ bộ đệm `Map` trong bộ nhớ (`AiService`, `PriceEstimatorService`, `GeocodingService`) và `ChatGateway.connectedUsers` trong một tiến trình NestJS.
- **Lý do:** Hệ thống chạy một instance backend, lưu lượng hiện tại chưa cần bộ đệm phân tán hay Socket.io adapter.
- **Ảnh hưởng:** Đã bỏ Redis khỏi tài liệu; khi mở rộng lên nhiều instance backend sẽ mở quyết định mới để thêm Redis cho cache và Socket.io adapter.

## ADR-018 — Tiền là `Decimal` trong CSDL và chuỗi thập phân ở biên API (`LC-006`)

- **Trạng thái:** Đã chốt (`LC-006`)
- **Quyết định:** Lưu mọi trường tiền bằng Prisma `Decimal` (`NUMERIC(18,2)` + `CHECK >= 0`); DTO và API REST nhận/trả chuỗi thập phân (ví dụ `"3500000.00"`), kiểm bằng `@IsDecimal`; web định dạng duy nhất qua `formatMoney` (`src/lib/money-format.ts`), cấm `Number()`/`parseFloat` để tính hoặc so tiền.
- **Lý do:** Prisma `Decimal` là đối tượng thập phân, ép sang `Number` gây sai số và lỗi kiểu; một số đơn vị điện/nước có thể có phần lẻ nên giữ chuỗi thập phân thay vì ép số nguyên.
- **Ảnh hưởng:** Triển khai đồng bộ tại `ENG-004`, `API-004`, `WEB-006` và gói `@phongtro/money` (`ENG-008`).

## ADR-019 — Miễn phí giai đoạn đầu, không thanh toán trực tuyến hay giữ cọc (`LC-008`)

- **Trạng thái:** Đã chốt (`LC-008`)
- **Quyết định:** Nền tảng miễn phí hoàn toàn ở giai đoạn đầu; không ví điện tử, không giữ hộ cọc, không tích hợp cổng thanh toán trực tuyến (VNPay/MoMo). Nếu thu phí sau này chỉ thu theo lượt đăng tin, không thu phần trăm giá thuê.
- **Lý do:** Giữ tiền hoặc thu % giá thuê phát sinh nghĩa vụ pháp lý trung gian thanh toán/môi giới; cần đo nhu cầu thật trước.
- **Ảnh hưởng:** Hoãn tính năng bảo vệ cọc (`FR-MONEY-006` trong [features-roadmap.md](../proposals/features-roadmap.md)); hợp đồng và hóa đơn điện nước chỉ ghi nhận xác nhận hai bên, không chuyển tiền.

## Câu hỏi đã chốt (lưu vết)

Toàn bộ 12 câu hỏi ở [docs/progress/pending/tech.md](../progress/pending/tech.md) (`LC-001…LC-006`) và [product.md](../progress/pending/product.md) (`LC-007…LC-012`) cùng các câu hỏi kiến trúc chưa đánh số trước đây đã được chốt:

| Câu hỏi | Số hiệu | ADR | Kết luận đã chốt |
|---|---|---|---|
| Chuyển từ `Role` enum sang năng lực? | `LC-001` (tech) | `ADR-011` | Chuyển sang `User.capabilities String[]` + `can()` (`ENG-009`, `WEB-007`); giữ `Role` làm nhãn hiển thị; cấm nhánh `role ===` mới |
| Tài liệu trong `docs/` là nguồn luật hay README gốc? | — (đã chốt) | `ADR-002` | `docs/` là nguồn sự thật cho agent và đội ngũ; README gốc chỉ giới thiệu sản phẩm |
| Xóa phòng có cascade chat, đánh giá, báo cáo? | `LC-011` (product) | `ADR-014` | Không; chuyển sang ẩn mềm `RoomStatus.HIDDEN` + `deletedAt` (`API-007`, `BR-ROOM-008`) |
| `Room.type`, `Report.status`, `Notification.type`, `Review.sentiment` thành enum? | `API-002` (todo backend) | `ADR-014` | Có; chuyển sang Prisma enum để CSDL kiểm soát (`API-002`) |
| Có cần RLS hoặc schema riêng theo miền? | — (đã chốt) | `ADR-014` | Không; một CSDL, kiểm quyền ở tầng service |
| Token lưu ở `localStorage` hay cookie `HttpOnly`? | — (đã chốt) | `ADR-009` | Giữ `localStorage` + Bearer xuyên suốt M1–M6; tách chuyển `HttpOnly` cookie + `refresh_tokens` thành việc bảo mật riêng trước mở công khai |
| Ô bản đồ lấy từ nguồn nào? | `LC-003` (tech) | `ADR-010` | Dùng Leaflet + `tile.openstreetmap.org` (`WEB-005`); xét nhà cung cấp trả phí khi vượt ~50.000 lượt/ngày |
| Số điện thoại chủ phòng có hiện công khai? | — (đã chốt) | `ADR-014` | Chỉ mở qua nút "Hiện số" cho người đăng nhập có lưu vết/chống thu thập (`BR-DATA-004`, `PIT-413`) |
| Có thêm hàng đợi/đệm cho Gemini và Cloudinary? | — (đã chốt) | `ADR-015` | Chưa; giữ cache `Map` 24h + xoay key Gemini, gắn `User-Agent` cho Nominatim |
| Bộ test nào làm trước? | `ENG-003` (todo backend) | `ADR-016` | Hoàn tất `reviews`, `fraud`, `price-estimator` trước, sau đó phủ các module còn lại + Playwright (`WEB-003`) |
| Chuyển `frontend/` và `backend/` sang pnpm workspace? | `LC-002` (tech) | `ADR-001`, `ADR-006` | Không; giữ `npm` với hai `package-lock.json` và liên kết `packages/*` bằng `file:` dependency (`ENG-008`) |
