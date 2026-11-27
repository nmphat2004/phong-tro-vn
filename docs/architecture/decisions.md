# Sổ quyết định kiến trúc (ADR)

> **Tóm tắt:** Mỗi quyết định có mã `ADR-NNN`, một câu quyết định, lý do, trạng thái (`Đã chốt` hoặc `Chờ chốt`) và ảnh hưởng. ADR-001 đến ADR-006 do chủ dự án chốt trong thiết kế bộ tài liệu; ADR-007 trở đi suy ra từ code đang chạy, ghi đúng trạng thái thật. Mục cuối dẫn các câu hỏi chờ chốt (số `LC-` cấp ở `docs/progress/pending/`).
> **Đọc khi:** Sắp đổi kiến trúc, thêm phụ thuộc, đổi mô hình quyền, hoặc không hiểu vì sao code làm theo một cách.
> **Không cần đọc nếu:** Chỉ sửa một màn hình hoặc một hàm theo đúng khuôn đã có.

Nguồn chốt ADR-001…ADR-006: `C:\NEO-platform\docs\superpowers\specs\2026-11-23-phong-tro-vn-docs-design.md` mục 6. ADR-007 trở đi: suy từ code, đường dẫn file ghi kèm.

Cách đánh số: không tái sử dụng mã; ADR bị thay thì giữ mục, đổi trạng thái thành `Đã thay bởi ADR-NNN`. ADR mới dùng số tiếp theo.

## ADR-001 — Giữ `frontend/` + `backend/`, thêm `packages/` dần

- **Trạng thái:** Đã chốt
- **Quyết định:** Không đổi cấu trúc sang `apps/`. Hai app giữ nguyên vị trí ở gốc repo; `packages/` tạo sau, rỗng lúc đầu, chỉ nhận kiểu TypeScript và cấu hình dùng chung khi thật cần.
- **Lý do:** Xáo trộn thư mục làm hỏng đường dẫn trong hai app đang chạy.
- **Ảnh hưởng:** `packages/` mới có khung (`AGENTS.md`, `README.md`), chưa có mã và chưa có workspace; xem `ENG-008` ở [docs/progress/todo/backend.md](../progress/todo/backend.md). Kiểu dữ liệu trùng giữa hai app hiện chép tay.

## ADR-002 — Bộ tài liệu đầy đủ theo khuôn NEO, nguồn sự thật là ADR + đặc tả tự viết

- **Trạng thái:** Đã chốt
- **Quyết định:** Dùng đủ cấu trúc tài liệu của NEO (luật agent, sổ lỗi, tiến độ, đề xuất, tài liệu miền), nhưng nội dung lấy từ ADR và đặc tả viết tay, không giả lập SRS.
- **Lý do:** Dự án không có SRS; bê nguyên khuôn NEO mà chép mã FR/LC giả sẽ sinh mã chết.
- **Ảnh hưởng:** Mọi tài liệu dùng mã `ADR-NNN`, `LC-NNN`, `BR-<MODULE>-NNN`, `ENG-00x`, `SCR-<MODULE>-NN`. Không có nguồn nào khác đặt mã. Riêng `ENG-` và `LC-` cấp ở `docs/progress/`, xem mục "Cách dùng" của [docs/README.md](../README.md).

## ADR-003 — Bộ mã truy vết riêng

- **Trạng thái:** Đã chốt
- **Quyết định:** Mã nghiệp vụ `BR-<MODULE>-NNN` (module: ROOM, REVIEW, CHAT, FRAUD, PRICE, USER, ADMIN, MONEY, LEASE, DATA), nghiệm thu `AC-<MODULE>-NNN`, màn `SCR-<MODULE>-NN`, quyết định `ADR-NNN`, câu hỏi `LC-NNN`, việc kỹ thuật `ENG-00x`.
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

## ADR-006 — Giữ `npm` ở hai app; `pnpm` + workspace chỉ cho `packages/`

- **Trạng thái:** Đã chốt
- **Quyết định:** `frontend/` và `backend/` tiếp tục dùng `npm` với `package-lock.json` riêng. Khi có `packages/`, dựng pnpm workspace riêng cho phần đó.
- **Lý do:** Tránh hai lockfile cho cùng một app.
- **Ảnh hưởng:** Chưa có `pnpm-workspace.yaml`; mọi lệnh cài đặt ở hai app dùng `npm ci`/`npm install`.

## ADR-007 — Dùng Prisma thay SQL thuần

- **Trạng thái:** Đã chốt
- **Quyết định:** Mọi truy vấn đi qua `PrismaService`; không `$queryRaw`/`$executeRaw` trong `backend/src`. Tìm kiếm, lọc, sắp xếp dựng bằng API của Prisma.
- **Lý do:** Đã chạy toàn bộ backend theo Prisma (`backend/src/prisma/prisma.service.ts`); kiểu dữ liệu sinh tự động, migration do Prisma quản lý. Đổi sang SQL thuần đòi viết lại toàn bộ, không có lợi ích tương xứng ở quy mô này.
- **Ảnh hưởng:** Một số biểu thức không dùng được Prisma (ví dụ chấm điểm gian lận cần đếm theo cửa sổ thời gian) phải gom trong bộ nhớ, xem `fake-review.service.ts`. Giá trị tiền trả về dạng `Prisma.Decimal` — phải chuyển sang chuỗi ở biên, không ép `Number` khi tính tiền.

## ADR-008 — Xác thực bằng JWT access + refresh, lưu ở localStorage

- **Trạng thái:** Đã chốt (cách lưu **Chờ chốt**, xem ADR-009)
- **Quyết định:** Access token 15 phút, refresh token 7 ngày, ký cùng `JWT_SECRET`/`JWT_REFRESH_SECRET`, payload `{ sub, email, role }`. Socket.io dùng lại access token. Web lưu cả hai token trong `localStorage`.
- **Lý do:** Đã chạy: `backend/src/auth/auth.service.ts` `generateTokens`, `backend/src/auth/strategies/jwt.strategy.ts`, `frontend/src/lib/axios.ts` (interceptor tự gọi `POST /auth/refresh` một lần cho cả hàng đợi), `frontend/src/stores/auth.store.ts`.
- **Ảnh hưởng:** Vai trò nằm trong token, nên đổi vai trò chỉ có hiệu lực sau khi token hết hạn hoặc xoay vòng (tối đa 15 phút). Không có danh sách thu hồi: đăng xuất chỉ xoá token ở trình duyệt. Lưu ở `localStorage` đọc được bằng JavaScript — rủi ro XSS, xem ADR-009.

## ADR-009 — Lưu token ở localStorage vs cookie HttpOnly

- **Trạng thái:** Đã chốt (cách lưu: câu "token hay cookie" ở mục "Câu hỏi chờ chốt")
- **Quyết định chưa chốt:** Giữ `localStorage` như hiện tại, hay chuyển sang cookie `HttpOnly` + `SameSite=Lax` và để Next.js gọi API phía máy chủ.
- **Lý do nghiêng về đổi:** `localStorage` đọc được từ bất kỳ script nào chạy trên trang, nên một lỗ XSS (kể cả qua gói phụ thuộc) là mất token. Sản phẩm sắp có người thuê thật nên đáng đổi. Ghi chú: code hiện tại **không** render HTML người dùng gửi (không có `dangerouslySetInnerHTML` cho nội dung phòng/bình luận; chỉ một script theme nhúng ở `frontend/src/app/layout.tsx`), nên rủi ro là qua phụ thuộc chứ không qua dữ liệu người dùng.
- **Ảnh hưởng nếu đổi:** Chạm `frontend/src/lib/axios.ts`, `frontend/src/stores/auth.store.ts`, `frontend/src/hooks/useSocket.ts`, `backend/src/auth/*`, `backend/src/main.ts` (`enableCors`), và socket phải đọc token từ cookie thay vì `handshake.auth`.

## ADR-010 — Bản đồ: Leaflet + Nominatim/Overpass, không Google Maps SDK

- **Trạng thái:** Đã chốt (theo code), nhưng ô bản đồ đang lấy từ máy chủ Google — **Chờ chốt** (`LC-003` ở [tech.md](../progress/pending/tech.md))
- **Quyết định:** Hiển thị bản đồ bằng Leaflet; đổi địa chỉ thành toạ độ bằng Nominatim; tìm tiện ích quanh bằng Overpass API. Không dùng Google Maps JavaScript SDK.
- **Lý do:** Code hiện tại là Leaflet (`frontend/src/components/room/room-map.tsx` dùng `react-leaflet`), backend gọi `nominatim.openstreetmap.org` và `overpass-api.de`/`overpass.kumi.systems` (`analytics/geocoding.service.ts`, `analytics/neighborhood.service.ts`). Không có SDK Google Maps trong `frontend/package.json`.
- **Ảnh hưởng:** `room-map.tsx` vẫn tải ô bản đồ từ `https://mt1.google.com/vt/...` và gắn nhãn "© Google Maps", đồng thời có `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` trong README. Dùng máy chủ ô bản đồ Google ngoài SDK vi phạm điều khoản sử dụng của Google và không có bảo đảm. Cần chốt nhà cung cấp ô bản đồ (`LC-003` ở [tech.md](../progress/pending/tech.md)). Nominatim và Overpass công cộng có giới hạn lượt gọi: hiện không gửi `User-Agent` riêng, không đệm kết quả ở server.

## ADR-011 — Phân quyền theo `Role` enum (ADMIN / LANDLORD / RENTER)

- **Trạng thái:** Đang chạy; **Chờ chốt** việc chuyển sang năng lực (`LC-001` ở [tech.md](../progress/pending/tech.md))
- **Quyết định hiện tại:** `Role` là enum trong `schema.prisma`; token mang `role`; `AdminGuard` so `role !== 'ADMIN'`, `LandlordGuard` so `role !== 'LANDLORD' && role !== 'ADMIN'` (`backend/src/auth/guards/`). Người dùng tự đổi được giữa `RENTER` và `LANDLORD` (`users.service.ts` `update`), không tự lên `ADMIN`.
- **Lý do đang dùng:** Ba vai trò đủ cho nghiệp vụ hiện tại; một enum rẻ hơn bảng năng lực.
- **Ảnh hưởng:** Rẽ nhánh theo tên vai trò nằm rải rác: `rooms.controller.ts` (`ADMIN` không báo cáo phòng), `reviews.service.ts` `remove` (`role !== 'ADMIN'`), `admin.service.ts` `toggleUserBan`, `frontend/src/app/(main)/dashboard/page.tsx` (`user.role !== 'LANDLORD'`). Thêm vai trò mới (ví dụ `MODERATOR`, `BROKER`) phải sửa nhiều nơi và dễ sót. Khuôn NEO cấm rẽ nhánh theo tên vai trò, chỉ theo năng lực.
- **Đề xuất:** Thêm bảng `capability` + `user_capability` (hoặc cột `capabilities text[]`), chuyển từng chỗ kiểm vai trò sang kiểm năng lực (`room.publish`, `review.moderate`, `report.resolve`, `user.ban`), giữ `Role` làm nhãn hiển thị. Đây là việc ít nhất cỡ một tuần; chỉ làm khi đã có người dùng thật cần vai trò thứ tư. Mã việc `ENG-009`.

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
- **Ảnh hưởng:** Mọi chỗ thiếu điều kiện `ownerId`/`userId` là lỗ hổng trực tiếp. Ví dụ đã thấy: `admin.service.ts` `getUsers` trả cả người đã xoá; `rooms.service.ts` `findOne` trả `phone` của chủ phòng cho mọi người (có chủ ý; câu "số điện thoại công khai" ở mục "Câu hỏi chờ chốt").

## ADR-015 — Ba dịch vụ ngoài có thể gánh rủi ro: Cloudinary, Gemini, OSM

- **Trạng thái:** Chờ chốt (câu "hàng đợi/đệm" ở mục "Câu hỏi chờ chốt")
- **Quyết định chưa chốt:** Cloudinary, Gemini và Nominatim/Overpass đều là dịch vụ công cộng có giới hạn lượt gọi hoặc tính phí. Chưa có hàng đợi, chưa có đệm ở server, chưa có kế hoạch khi hết hạn mức.
- **Lý do nghiêng về giữ:** Đổi nhà cung cấp ảnh sang S3/MinIO hay đổi AI sang nhà khác là việc lớn. Dùng tiếp nhưng phải biết giới hạn.
- **Ảnh hưởng:** `AiService` đã có xoay vòng nhiều key và bắt lỗi; Cloudinary không có thử lại; Overpass đã có hai máy chủ dự phòng; Nominatim **không** có `User-Agent` riêng — vi phạm chính sách sử dụng và dễ bị chặn.

## ADR-016 — Không có test tự động

- **Trạng thái:** Đang chạy; **Chờ chốt** lộ trình; danh sách test đầu tiên là `ENG-003` ở [todo/backend.md](../progress/todo/backend.md)
- **Quyết định hiện tại:** Chỉ có `backend/test/app.e2e-spec.ts` (stub của Nest) và `backend/test/jest-e2e.json`. Không có `*.spec.ts` nào trong `backend/src`, không có test ở `frontend/`.
- **Lý do (ghi trung thực):** Chưa từng viết, không phải quyết định kỹ thuật.
- **Ảnh hưởng:** Mọi dòng `BR-*` trong [business-rules.md](../business-rules.md) có cột thi hành `chưa code`. Sắp có người thuê thật: bộ luật gian lận, ước lượng giá và điều kiện đánh giá nên có test đơn vị trước tiên vì đó là chỗ sai gây thiệt hại.

## Câu hỏi chờ chốt

Mỗi câu một dòng, kèm đề xuất. Khi chốt: chuyển kết luận vào ADR tương ứng, đổi trạng thái LC sang `Đã chốt` và ghi ngày.

**Số `LC-` chỉ cấp một nơi:** [docs/progress/pending/product.md](../progress/pending/product.md) (nghiệp vụ, `LC-007`…`LC-012`) và [docs/progress/pending/tech.md](../progress/pending/tech.md) (kỹ thuật, `LC-001`…`LC-006`). Bảng dưới chỉ ghi các câu **chưa có số** ở hai file đó, nhưng cũng chưa xin số; khi chốt thì xin số ở `tech.md`/`product.md` trước.

| Câu hỏi | Số hiệu nếu đã có | ADR | Đề xuất |
|---|---|---|---|
| Có chuyển từ `Role` enum sang năng lực không, và khi nào? | `LC-001` (tech) | ADR-011 | Chưa làm ngay; làm khi có vai trò thứ tư thực sự cần. Trước đó cấm thêm nhánh `role ===` mới |
| Tài liệu trong `docs/` có phải nguồn luật cho agent, hay README gốc vẫn đứng trên? | chưa có số | ADR-002 | Tài liệu trong `docs/` là nguồn luật; README gốc chỉ giữ giới thiệu sản phẩm |
| Xoá phòng có được xoá luôn chat, đánh giá, báo cáo theo cascade không? | `LC-011` (product) | ADR-014 | Không; đổi sang ẩn mềm trước khi có người thuê thật |
| `Room.type`, `Report.status`, `Notification.type` có thành enum không? | `API-002` (todo backend) | ADR-014 | Có, để đối soát và đếm được |
| Có cần RLS hoặc schema riêng theo miền không? | — (đã chốt) | ADR-014 | Không |
| Token lưu ở `localStorage` hay cookie `HttpOnly`? | chưa có số | ADR-009 | Chuyển sang cookie `HttpOnly` trước khi mở cho người thuê thật |
| Ô bản đồ lấy từ đâu: máy chủ Google như hiện tại, OpenStreetMap công cộng, hay nhà cung cấp trả phí (MapTiler, Goong)? | `LC-003` (tech) | ADR-010 | Dùng ô OSM công cộng trước; tính nhà cung cấp trả phí khi vượt 50.000 lượt tải/ngày |
| Số điện thoại chủ phòng có hiện công khai ở trang chi tiết phòng không? | chưa có số | ADR-014 | Hiện, nhưng bọc nút "Hiện số" để có vết và chống thu thập tự động |
| Có thêm hàng đợi/đệm cho Gemini và Cloudinary không? | chưa có số | ADR-015 | Chưa; thêm khi đo được lượt gọi thật |
| Bộ test nào làm trước? | `ENG-003` (todo backend) | ADR-016 | Đơn vị cho `FakeListingService`, `FakeReviewService`, `PriceEstimatorService`, `ReviewsService.checkReviewEligibility` |
| Có chuyển `frontend/` và `backend/` sang pnpm workspace chung với `packages/` không? | `LC-002` (tech) | ADR-001, ADR-006 | Không, giữ `npm` ở hai app cho tới khi `packages/` có mã thật |
