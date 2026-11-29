# Đã làm — backend — rooms

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### AI soạn bản nháp tin từ ảnh (lead)

- Việc: `FR-ROOM-012` / `ENG-038` — việc backend **cuối cùng** của roadmap tính năng. `POST /rooms/draft-from-images` (multipart, ≤ 6 ảnh JPEG/PNG/WebP, 10 lượt/phút/tài khoản vì mỗi lượt là tiền thật) trả `{ fields, withheld, aiUsed, notice }`.
  - **`ADR-012`: máy đề xuất, người duyệt** (`BR-ROOM-013`) — route **không tạo tin**, **không lưu ảnh** lên Cloudinary (ảnh nháp chưa phải ảnh tin đăng; giữ ảnh người dùng trên CDN trước khi họ đồng ý đăng là thu thập dữ liệu vô cớ). Mọi trường trả về mang `suggested: true` + `needsConfirmation: true`; chủ phòng sửa rồi tự bấm đăng.
  - **`BR-ROOM-014`: AI không đoán giá, cọc, địa chỉ** — ba trường đó bị vứt khỏi kết quả và trả trong `withheld` kèm lý do để web nói rõ "bạn tự điền". Giá/số điện thoại lọt vào tiêu đề hay mô tả do AI viết cũng bị `stripForbiddenMentions()` xoá: giá trong mô tả là giá **không qua kiểm duyệt**, không nằm trong trường `price`.
  - **`BR-DATA-011`** — `DRAFT_DATA_NOTICE` nói rõ ảnh sang Google Gemini và máy chỉ soạn nháp, do backend trả nên web và app dùng đúng một câu.
  - Tiện nghi do AI nêu được ánh xạ về `Amenity.name` thật; tên bịa bị bỏ (không có `amenityId` để gắn). Diện tích ngoài dải 5–200 m² bị **bỏ** chứ không kẹp về biên — kẹp chỉ làm con số sai trông như thật.
  - **Hạ cấp thay vì ném lỗi:** thiếu khoá AI, mô hình lỗi 429, hay trả chuỗi không đọc được đều cho bản nháp rỗng + `aiUsed: false`; soạn nháp hỏng không được chặn đường đăng tin (`BR-FRAUD-008` cùng tinh thần).
  - `AiService` thêm `generateVision()` + `isAvailable()`, cache theo **nội dung ảnh** chứ không chỉ prompt (hai bộ ảnh khác nhau cùng prompt không được dùng chung cache). `RoomsModule` import `AnalyticsModule` để dùng đúng một `AiService`, không tạo client thứ hai xoay vòng key độc lập.
- Mã: `FR-ROOM-012`, `ENG-038`; `BR-ROOM-013`, `BR-ROOM-014`, `BR-DATA-011`, `ADR-012`; `AC-ROOM-027…044`
- File: `backend/src/rooms/rooms.draft.ts`, `backend/src/rooms/rooms.draft.service.ts`, `backend/src/analytics/ai.service.ts`, `backend/src/rooms/{rooms.controller.ts,rooms.module.ts}`, `backend/src/rooms/{rooms.draft.spec.ts,rooms.draft.service.spec.ts}`, `backend/src/analytics/ai.service.spec.ts`, `backend/test/room-draft.e2e-spec.ts`; web: `frontend/src/app/(main)/post/_components/draft-from-images-panel.tsx`, `frontend/src/lib/catalog/room-form.ts`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **52 suite / 632 test** đạt; `npm run test:e2e` **13 suite / 103 test** đạt; `npx nest build` đạt. Web: `npx tsc --noEmit` đạt, `npm run lint` 0 lỗi, `npm run build` đạt; đã mở `/post` bằng tài khoản chủ trọ thật trên `npm run dev` và thấy khối ở bước 3 (bấm "Soạn nháp" khi chưa có ảnh báo lỗi đúng).
- Commit: `feat(rooms): AI soạn bản nháp tin từ ảnh, người tự đăng`
- Còn lại: (1) chưa có nút soạn nháp ở `/post/[id]`; (2) test chạy trên ảnh giả nên chỉ kiểm được nhánh hạ cấp — chưa kiểm với ảnh phòng thật + khoá Gemini thật; (3) `DRAFT_DATA_NOTICE` mới hiện trong luồng web, chưa có trang chính sách riêng cho `BR-DATA-011`.

### API ghi chỉ số điện nước theo tháng (DeepSeek Harness)

- Việc: `FR-LEASE-003` bản gọn. Bảng `meter_readings` (`roomId`, `kind` `ELECTRICITY|WATER`, `period` ngày 1 tháng, `previous`, `current`, `unitPrice`, `note`) với unique `(roomId, kind, period)` để nhập lại thì sửa chứ không tạo dòng thứ hai. Tiêu thụ = `current - previous`; thành tiền = tiêu thụ × `unitPrice` **đã chép lại** nên đổi đơn giá sau này không làm sai hoá đơn cũ (`BR-MONEY-004`). Tính trên Prisma `Decimal`, không qua `number` (`BR-MONEY-006`). `POST /rooms/:id/meter-readings` (chủ phòng, `LandlordGuard`) và `GET /rooms/:id/meter-readings` (chủ phòng + admin).
- Mã: `FR-LEASE-003`; `BR-LEASE-010`, `BR-MONEY-004`, `BR-MONEY-006`, `AC-METER-001…007`
- File: `backend/prisma/schema.prisma`, migration `20261128000008_add_meter_readings`, `backend/src/rooms/rooms.meter.ts`, `backend/src/rooms/rooms.meter.spec.ts`, `backend/src/rooms/dto/meter-reading.dto.ts`, `backend/src/rooms/{rooms.service.ts,rooms.controller.ts}`, `backend/test/meter-readings.e2e-spec.ts`
- Kiểm: `npx prisma migrate deploy` áp đạt (15 migration); `npx jest src/rooms/rooms.meter` 13/13 đạt; `npm test` 24 suite / 171 test đạt; `npx eslint src --max-warnings=0` exit 0; `npm run test:e2e` **16/16 đạt** trên Supabase thật (ghi chỉ số → đọc lại thấy 55 kWh = 192.500 đ; nhập lại cùng tháng sửa chứ không thêm; chỉ số mới < cũ trả 400; người khác 403)
- Commit: chưa commit
- Còn lại: (1) chỉ số gắn **phòng** chứ chưa gắn hợp đồng thuê — bảng `leases` thuộc đợt 3, nên hiện chưa biết ai là người thuê để cho họ xem; (2) `BR-LEASE-010` chỉ chặn `current >= previous`, chưa chặn chỉ số đầu kỳ lệch với chỉ số cuối kỳ của tháng trước; (3) chưa có `utility_invoices` và bước đối chiếu hai phía.


### Tiền ở tầng tính toán: một helper có tên, DTO cho `price-estimate` (DeepSeek Harness)

- Việc: phần 2 của `ENG-004`. Thêm `src/common/money-stat.ts` (`moneyToStatNumber`, `moneyListToStatNumbers`) và thay 5 chỗ `Number(<tiền>)` trần ở `fraud` (`fake-listing.service.ts`), `recommendation` (3 chỗ), `analytics` (`seasonal.service.ts`, `price-estimator.service.ts`) — helper ghi rõ đây là quy đổi **chỉ để tính thống kê**, không dùng cho tiền ghi CSDL hay trả API. Thêm `PriceEstimateQueryDto` thay 9 tham số `parseFloat`/`parseInt` trần ở `analytics.controller.ts`: `area` phải là số ≥ 1, `amenityCount`/`floor` là số nguyên ≥ 0, bốn trường tiền kiểm bằng `@Matches` chuỗi thập phân.
- Mã: `ENG-004`; `BR-MONEY-001`, `BR-MONEY-002`, `BR-MONEY-005`, `BR-PRICE-007`
- File: `backend/src/common/money-stat.ts`, `backend/src/common/money-stat.spec.ts`, `backend/src/analytics/dto/price-estimate-query.dto.ts`, `backend/src/analytics/analytics.controller.ts`, `backend/src/analytics/{seasonal,price-estimator}.service.ts`, `backend/src/fraud/fake-listing.service.ts`, `backend/src/recommendation/recommendation.service.ts`
- Kiểm: `npm test` 19 suite / 128 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: hồi quy OLS và chuẩn hoá cosine buộc dùng số thực nên `estimate()` vẫn nhận `number` — đã ghi chú lý do trong DTO; nếu sau này cần tính tiền chính xác (cộng/trừ) thì phải qua `packages/money` (`ENG-008`)


### Chủ phòng đổi trạng thái theo bảng chuyển (DeepSeek Harness)

- Việc: thêm `PUT /rooms/:id/status` + `changeOwnerRoomStatus` + `canOwnerChangeStatus` (`src/rooms/room-status.ts`). Chủ chỉ được `AVAILABLE ↔ HIDDEN` và `AVAILABLE → RENTED`; `RENTED → AVAILABLE` và mọi chuyển sang `PENDING` trả `400` kèm thông điệp tiếng Việt. Web `/dashboard` gọi endpoint mới qua `changeRoomStatus` thay vì gửi `status` qua `PUT /rooms/:id` (đường cũ backend bóc mất nên báo "thành công" mà không đổi gì), và hiện thông điệp lỗi của backend.
- Mã: `ENG-010`; `BR-ROOM-004`, `BR-ROOM-005`, `AC-ROOM-011`, `AC-ROOM-012`, `PIT-104`
- File: `backend/src/rooms/room-status.ts`, `backend/src/rooms/room-status.spec.ts`, `backend/src/rooms/rooms.write.ts`, `backend/src/rooms/rooms.service.ts`, `backend/src/rooms/rooms.controller.ts`, `backend/src/rooms/dto/room.dto.ts`, `frontend/src/lib/api/room.api.ts`, `frontend/src/app/(main)/dashboard/page.tsx`
- Kiểm: `npx jest src/rooms/room-status` 8/8 đạt; `npm test` 18 suite / 123 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` hai app exit 0
- Commit: chưa commit
- Còn lại: chưa mở `npm run dev` bấm thử ba nút trên `/dashboard`

### Chấm gian lận không nuốt lỗi (DeepSeek Harness)

- Việc: thay hai khối `try { … } catch (error) { console.error(…) }` trong `rooms.write.ts` bằng một hàm `analyzeRoomQuietly` dùng `Logger.warn` có `roomId` và hành động (`create`/`update`). Lỗi chấm gian lận vẫn không chặn đăng tin (dữ liệu đã ghi xong) nhưng nay để lại vết grep được.
- Mã: `ENG-015`; `PIT-104`, `PIT-106`, `BR-ROOM-010`
- File: `backend/src/rooms/rooms.write.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npx eslint src --max-warnings=0` exit 0; `npm test` 18 suite / 123 test đạt
- Commit: chưa commit
- Còn lại: chưa thêm cột `fraudAnalyzedAt` để biết lần nào chấm hỏng (cần migration, chờ Postgres; việc `ENG-016`)

### Chuẩn hoá DTO tìm kiếm (DeepSeek Harness)

- Việc: `SearchRoomDto` thêm `@IsInt()` cho `page`/`limit`/`minArea`/`maxArea`, `@Min(0) @Max(5)` cho `minRating`, đổi `sortBy` từ `@IsString()` sang `@IsIn(['newest','price_asc','price_desc','rating'])`. Trước đây `limit` vượt 100 và `sortBy` lạ lọt xuống truy vấn (rơi im lặng về `createdAt desc`).
- Mã: `ENG-011`; `BR-ROOM-011`, `AC-SEARCH-001…003`, `PIT-108`
- File: `backend/src/rooms/dto/room.dto.ts`, `backend/src/rooms/rooms.search-dto.spec.ts`
- Kiểm: `npx jest src/rooms/rooms.search-dto` 9/9 đạt; `npm test` 18 suite / 123 test đạt; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: `rooms.search.ts` vẫn tự đặt `page = 1`, `limit = 10`, `sortBy = 'newest'` khi destructuring — trùng mặc định DTO (`PIT-108`), để dọn cùng lúc với `ENG-004` phần 2


### Unit test `auth`, `upload`, `admin`, `notifications` (DeepSeek Harness)

- Việc: phủ nốt phần unit test còn thiếu của `ENG-003`: `auth.service.spec.ts` (15 test: đăng ký trùng email, tài khoản bị khoá, tài khoản Google chưa có mật khẩu, sai mật khẩu, không trả `passwordHash`, refresh token hỏng, quên mật khẩu không tiết lộ email, mã OTP hết hạn/đã dùng), `upload.service.spec.ts` (5 test: cắt khung 1280×720, lỗi Cloudinary, thiếu `etag`, nhiều ảnh giữ thứ tự, xoá ảnh), `admin.service.spec.ts` (11 test: không khoá được ADMIN, đổi trạng thái tin, duyệt/xoá đánh giá tính lại điểm, báo cáo, lỗi chấm gian lận trả `null`), `notifications.service.spec.ts` (6 test: bỏ `NEW_MESSAGE` khi đếm, đánh dấu đọc kèm `userId`).
- Mã: `ENG-003`; `AC-AUTH-001…004`, `AC-UPLOAD-001`, `AC-ADMIN-001…004`, `AC-NOTIF-001…002`, `BR-AUTH-001`, `BR-AUTH-003`, `BR-AUTH-004`, `BR-DATA-002`, `BR-DATA-004`, `BR-DATA-007`, `BR-ADMIN-002`
- File: `backend/src/auth/auth.service.spec.ts`, `backend/src/upload/upload.service.spec.ts`, `backend/src/admin/admin.service.spec.ts`, `backend/src/notifications/notifications.service.spec.ts`
- Kiểm: `npm test` 15 suite / 100 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: E2E API đủ luồng (`test/app.e2e-spec.ts` mới có 2 test smoke) **chưa chạy được** vì Postgres/Docker không chạy trên máy này


### Unit test tìm kiếm và bản đồ địa danh (DeepSeek Harness)

- Việc: viết `rooms.district-map.spec.ts` giữ hành vi tách file ở `ENG-001`: `getDistrictSearchTerms('quận 1')` kéo theo tên quận và phường cũ; tìm theo phường (`'phường bến thành'`) **không** kéo tên quận (nhánh `isWardSearch`); `normalizeSearchQuery` đổi `Q.1` → `quận 1` và gọn khoảng trắng. Test thay cho hai file tạm so sánh với HEAD đã xoá.
- Mã: `ENG-001`, `ENG-003`; `BR-ROOM-010`, `FR-ROOM-010`
- File: `backend/src/rooms/rooms.district-map.spec.ts`
- Kiểm: `npx jest src/rooms` 12/12 test đạt; `npx eslint src --max-warnings=0` exit 0
- Commit: chưa commit
- Còn lại: `rooms.search.ts`/`rooms.write.ts` chưa có test riêng (`ENG-003`)


### Tiền đi qua chuỗi thập phân và `Decimal` (DeepSeek Harness)

- Việc: DTO `CreateRoomDto`/`UpdateRoomDto` bốn trường tiền (`price`, `electricityCost`, `waterCost`, `deposit`) và `SearchRoomDto` (`minPrice`, `maxPrice`) đổi từ `@Type(() => Number)` sang **chuỗi thập phân** (`@IsDecimal` + `MONEY_DECIMAL_PATTERN` tối đa 2 phần lẻ, giá > 0 theo `BR-MONEY-003`). Service ghi nguyên chuỗi xuống cột `Decimal`; Prisma serialize `Decimal` ra chuỗi nên response đã đúng `BR-MONEY-002`. Sửa kèm lỗi `this.prisma` trong `rooms.search.ts` (hàm rời, `tsc` không bắt vì `strict` tắt).
- Mã: `ENG-004`; `BR-MONEY-001…003`, `BR-ROOM-001`, `LC-006` (`ADR-018`)
- File: `backend/src/rooms/dto/room.dto.ts`, `backend/src/rooms/rooms.write.ts`, `backend/src/rooms/rooms.search.ts`, `backend/src/rooms/rooms.money.spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npx eslint src --max-warnings=0` exit 0; `npm test` 8 suite / 36 test đạt (8 test mới ở `rooms.money.spec.ts`); `npm run build` đạt
- Commit: chưa commit
- Còn lại: cột CSDL vẫn `DECIMAL(65,30)` chưa có `CHECK` — việc `API-004`; service `analytics`/`fraud`/`recommendation` vẫn `Number(r.price)` để tính, ghi nhận ở `ENG-004` phần còn lại


### Tách `rooms.service.ts` theo chức năng (DeepSeek Harness)

- Việc: tách file 1.883 dòng thành `rooms.search.ts` (tìm kiếm/lọc), `rooms.write.ts` (tạo/sửa/xoá), `rooms.report.ts` (báo tin), `rooms.district-map.ts` (chuẩn hoá từ khoá + tra quận/phường) và hai bảng dữ liệu `rooms.ward-names.ts`, `rooms.district-names.ts`; `RoomsService` còn 84 dòng, chỉ chuyển tiếp và giữ `findOne`, `findByOwner`, `findAllAmenities`. Controller và module không phải sửa.
- Mã: `ENG-001`; `FR-ROOM-001…010`, `BR-ROOM-003`, `BR-ROOM-004`, `BR-ROOM-006`, `BR-ROOM-010`
- File: `backend/src/rooms/{rooms.service.ts,rooms.search.ts,rooms.write.ts,rooms.report.ts,rooms.district-map.ts,rooms.ward-names.ts,rooms.district-names.ts,rooms.district-map.spec.ts}`
- Kiểm: `npx tsc --noEmit` exit 0; `npx eslint src --max-warnings=0` exit 0; `npm test` 7 suite / 28 test đạt (thêm 4 test mới cho `rooms.district-map.spec.ts`)
- Commit: chưa commit
- Còn lại: `rooms.write.ts` vẫn `catch` + `console.error` khi chấm gian lận lỗi (`ENG-015`); `ENG-010` (chủ phòng đổi trạng thái) nay sửa được vì file đã tách
