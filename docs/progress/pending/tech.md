# Chờ chốt — kỹ thuật

> **Tóm tắt:** Sáu câu hỏi công nghệ đang chặn việc code: phân quyền theo vai trò hay năng lực, giữ npm hay chuyển pnpm workspace, Google Maps hay Leaflet, Redis dùng vào việc gì, có dùng next-intl, và kiểu dữ liệu tiền ở biên API. Mỗi câu có một đề xuất.
> **Đọc khi:** Việc todo ghi điều kiện `LC-001…LC-006`, hoặc chuẩn bị thêm thư viện.
> **Không cần đọc nếu:** Việc không chạm công nghệ, phân quyền hay tiền.

Cách ghi trạng thái và chốt: [README.md](README.md). Câu hỏi nghiệp vụ ở [product.md](product.md).

## LC-001 — Phân quyền: giữ `Role` enum hay chuyển sang năng lực

- **Hoàn cảnh:** `Role` enum ba giá trị (`ADMIN`, `LANDLORD`, `RENTER`) trong `backend/prisma/schema.prisma:11`; guard so `user.role` (`auth/guards/landlord.guard.ts:23`, `admin.guard.ts:23`); web rẽ nhánh vai trò ở 12 chỗ.
- **Vấn đề thật:** một người vừa là chủ phòng vừa là người thuê không làm được cả hai việc cùng lúc; thêm vai trò mới (môi giới, nhân viên kiểm duyệt) phải sửa guard ở khắp nơi.
- **Đề xuất:** chuyển sang năng lực (`room.create`, `review.moderate`, `user.ban`, `room.report.read`) lưu ở cột `User.capabilities String[]`; `Role` giữ làm nhãn hiển thị. Làm cùng lúc backend và một helper `can()` ở web.
- **Ảnh hưởng:** `ENG-009`, `WEB-007`; chưa chốt thì không được thêm nhánh vai trò mới.
- **Trạng thái:** đã chốt.
- **Kết luận:** Chuyển sang năng lực (`User.capabilities String[]`), giữ `Role` làm nhãn hiển thị; triển khai đồng bộ backend (`ENG-009`) và helper `can()` trên web (`WEB-007`), cập nhật `ADR-011`.

## LC-002 — Giữ npm ở hai app hay chuyển pnpm workspace

- **Hoàn cảnh:** `backend/package.json` và `frontend/package.json` mỗi cái một `package-lock.json`; `packages/` chỉ có `AGENTS.md`; hai app dùng phiên bản Node khác nhau (`@types/node` 22 ở backend, 20 ở frontend).
- **Đề xuất:** khi bắt đầu `ENG-008`, chuyển sang pnpm workspace ở gốc (`pnpm-workspace.yaml` gồm `backend`, `frontend`, `packages/*`), xóa hai lockfile npm trong cùng một commit; hoặc giữ npm và dùng `file:` dependency cho `packages/`.
- **Ảnh hưởng:** `ENG-008`, `ENG-007` (CI dùng lockfile nào), mọi tài liệu ghi `npm install`.
- **Trạng thái:** đã chốt.
- **Kết luận:** Chọn phương án B: giữ `npm` với `package-lock.json` riêng ở `backend/` và `frontend/`, liên kết `packages/*` qua `file:` dependency (`ADR-001`, `ADR-006`), giữ nguyên CI hiện có.

## LC-003 — Bản đồ: Google Maps SDK hay Leaflet

- **Hoàn cảnh:** code dùng Leaflet (`leaflet`, `react-leaflet` trong `frontend/package.json`) với ô `mt1.google.com` (`components/room/room-map.tsx:176`) — đây là endpoint không chính thức, không có SLA; geocode dùng Nominatim + Overpass (`backend/src/analytics/geocoding.service.ts`, `neighborhood.service.ts`). `README.md:37,68,84` ghi Google Maps API; **không** có `@googlemaps/*` trong `package.json`, **không** có `GOOGLE_MAPS_API_KEY` được đọc ở `backend/src` (biến chỉ xuất hiện trong `README.md:223`).
- **Đề xuất ngắn hạn:** giữ Leaflet, thay ô `mt1.google.com` bằng `tile.openstreetmap.org` cho đúng giấy phép; sửa `README.md`. Dài hạn nếu cần "đường đi/địa chỉ chuẩn": Google Maps Platform (có phí, cần khóa, cần billing).
- **Ảnh hưởng:** `WEB-005`, `DOC-003`, [system-overview.md](../../architecture/system-overview.md) mục 6; tính năng "thời gian đi làm" đợt 4 của [features-roadmap.md](../../proposals/features-roadmap.md) phụ thuộc câu này.
- **Trạng thái:** đã chốt.
- **Kết luận:** Áp dụng đề xuất ngắn hạn: giữ Leaflet, thay ô `mt1.google.com` bằng `tile.openstreetmap.org` kèm `© OpenStreetMap contributors` (`WEB-005`, `ADR-010`).

## LC-004 — Redis khai trong stack nhưng chưa dùng: bỏ hay dùng thật

- **Hoàn cảnh:** `grep -r "redis" backend/src` **không ra kết quả nào** (chỉ có `cache`/`Cache` là `Map` trong bộ nhớ: `analytics/ai.service.ts:19`, `analytics/price-estimator.service.ts:31`, `analytics/geocoding.service.ts:76`, `rooms/geocoding.service.ts:8`). `docker-compose.yml` chỉ dựng `postgres`. `README.md:76,112,154,208` vẫn khai Redis.
- **Đề xuất:** **chưa dùng** — bỏ Redis khỏi README và tech-stack cho đến khi chạy nhiều hơn một bản và cần chia sẻ bộ đệm hoặc danh sách socket (`ChatGateway.connectedUsers`). Khi đó Redis đúng việc là bộ đệm AI/geocode + Socket.io adapter.
- **Ảnh hưởng:** `DOC-003`; ghi ở system-overview mục 5 với mã cũ `ENG-006` (khác `ENG-006` bí mật hiện dùng).
- **Trạng thái:** đã chốt.
- **Kết luận:** Chưa dùng Redis; bỏ khỏi stack/tài liệu, giữ bộ đệm `Map` trong bộ nhớ cho tới khi chạy nhiều instance backend (`ADR-017`).

## LC-005 — Có dùng next-intl (đa ngôn ngữ) hay chỉ tách hằng tiếng Việt

- **Hoàn cảnh:** chữ tiếng Việt viết cứng trong component; chưa có `next-intl` trong `frontend/package.json`. Người dùng mục tiêu là người thuê Việt Nam.
- **Đề xuất:** tách hằng ra `src/lib/messages/` trước (`WEB-001` bước 1, không cần gói mới). Chỉ cài `next-intl` nếu chủ dự án xác nhận sẽ có bản tiếng Anh (người nước ngoài thuê trọ) — khi đó cần thêm route `[locale]` và đổi toàn bộ link.
- **Ảnh hưởng:** `WEB-001` bước 2; mọi route hiện không có tiền tố ngôn ngữ.
- **Trạng thái:** đã chốt.
- **Kết luận:** Tách chuỗi tiếng Việt ra `src/lib/messages/<module>.ts` trước (`WEB-001` bước 1), chưa cài `next-intl` và chưa thêm route `[locale]`.

## LC-006 — Kiểu tiền ở biên API: chuỗi thập phân hay số nguyên VND

- **Hoàn cảnh:** Prisma lưu `Decimal(65,30)`; DTO nhận `number`; `frontend/src/types/index.ts:14` khai `price: number`; một số chỗ web `Number(room.electricityCost)` (giá trị Prisma `Decimal` là đối tượng, không phải số).
- **Đề xuất:** API trả **chuỗi thập phân** (`"3500000.00"`) và nhận chuỗi ở DTO (`@IsDecimal`), web định dạng qua một hàm (`formatMoney`). Không dùng số nguyên VND vì cột điện nước có thể tính theo m³/kWh với phần lẻ (chờ LC-007 xác nhận đơn vị).
- **Ảnh hưởng:** `ENG-004`, `WEB-006`, `API-004`, `API-006`; mọi màn hiển thị giá.
- **Trạng thái:** đã chốt.
- **Kết luận:** Biên API dùng chuỗi thập phân (`"3500000.00"`) với `@IsDecimal`; CSDL dùng `NUMERIC(18,2)` + `CHECK >= 0`; web định dạng bằng `formatMoney` (`ADR-018`, `ENG-004`, `API-004`, `WEB-006`).

## LC-013 — `sumInvoice()` giữ `Decimal` hay chuyển sang bigint đồng

- **Hoàn cảnh:** `backend/src/lease/lease.invoice.ts:60` cộng tiền hoá đơn bằng `Prisma.Decimal`. `ENG-004` đã chuyển các chỗ cộng/trừ khác sang `@phongtro/money` (bigint đơn vị đồng) theo `LC-006`.
- **Vấn đề thật:** dòng tiền ở đây là `(chỉ số mới − chỉ số cũ) × đơn giá` — **nhân hai số thập phân**. Bigint không nhân thập phân được nếu không tự quản quy mô (ví dụ nhân theo phần nghìn rồi chia lại), và mỗi cách chọn quy mô cho ra kết quả làm tròn khác nhau ở dòng lẻ. Đổi sang bigint mà không chốt cách làm tròn là **đổi số tiền trên hoá đơn thật**.
- **Vì sao chưa đổi:** `LC-006` chốt **biên API** dùng chuỗi thập phân và **CSDL** dùng `NUMERIC(18,2)` + `CHECK >= 0`. Hàm này là tính **nội bộ** trước khi ghi `NUMERIC(18,2)`, nên `Decimal` là công cụ đúng cho phép nhân thập phân; nó không vi phạm luật nào hiện hành.
- **Đề xuất:** giữ `Decimal` ở `sumInvoice()`. Chỉ đổi nếu sau này cần tính tiền bằng bigint từ đầu đến cuối (ví dụ để tránh hoàn toàn phụ thuộc `Prisma.Decimal`) — khi đó phải chốt **quy mô và cách làm tròn** trước, kèm test đối chiếu số tiền cũ/mới trên hoá đơn mẫu.
- **Ảnh hưởng:** `ENG-004` (phần còn lại). Không chặn việc gì.
- **Trạng thái:** đã chốt — **giữ `Decimal`**, có lý do ở trên.
- **Kết luận:** `sumInvoice()` giữ `Prisma.Decimal` vì có phép nhân thập phân; `ENG-004` coi như đóng ở phần này.

## LC-014 — Dòng todo đã xong: xoá hay giữ và đánh dấu

- **Hoàn cảnh:** `docs/progress/update-rules.md` mục 4 (bước 2) từng ghi *"xoá dòng của việc vừa xong"*. Thực tế phiên này lại gạch đầu dòng `~~…~~` và thêm `**Đã đóng**`, để nguyên dòng — nên `todo/backend.md` thành 41/41 dòng đã đóng.
- **Vấn đề thật:** luật và thực tế lệch nhau thì **luật thắng** — phiên agent sau đọc luật sẽ xoá các dòng đó, mất công tra cứu mà chủ dự án muốn giữ. Ngược lại, giữ lại hết thì file todo không còn trả lời được câu "còn việc gì?" nếu chỉ nhìn số dòng.
- **Đề xuất (chủ dự án đã chọn a):** giữ dòng, gạch đầu dòng + `**Đã đóng**`; chi tiết đặt ở `done/` và dẫn link. Việc còn phần **ngoài phạm vi repo** hoặc **chờ quyết định sản phẩm** thì ghi rõ nhóm đó trong dòng. "Còn việc gì" đọc bằng **lọc dòng chưa có `**Đã đóng**`**, không đọc bằng số dòng.
- **Ảnh hưởng:** `docs/progress/update-rules.md` mục 4 bước 2 + khối tóm tắt đầu file. Mọi agent ghi tiến độ.
- **Trạng thái:** đã chốt.
- **Kết luận:** giữ dòng todo đã xong kèm `**Đã đóng**`; không xoá.
