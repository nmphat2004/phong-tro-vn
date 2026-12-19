# Đã làm — backend — upload (băm nội dung ảnh)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Hạn mức ảnh theo tài khoản mỗi ngày (`ENG-041`)

- Việc: thêm bảng `upload_usage` khoá `(userId, day)` với `upsert` + `increment` nguyên tử (`DAILY_UPLOAD_LIMIT = 100`), ngày tính theo giờ Việt Nam (`vnDayKey`), ghi nhận trước khi đẩy CDN, và thêm `GET /upload/images/quota`.
- Mã: `ENG-041`, `FR-UPLOAD-007`, `API-008`; `AC-UPLOAD-050…060`
- File: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261201000026_add_upload_usage/migration.sql`, `backend/src/upload/{upload.quota.ts,upload.quota.spec.ts,upload.controller.ts}`
- Kiểm: theo commit gốc: `tsc`, `eslint src --max-warnings=0`, `npm test` 822, `nest build`, `prisma migrate deploy` đạt; đã kiểm quota và chặn 400 thật qua HTTP
- Commit: `4e1406c` (bổ sung mục `done/` vì commit gốc chưa ghi)

### `POST /upload/images` thiếu xác thực và trả 500 khi thiếu file (`ENG-041`)

- Việc: route tải ảnh **không có `JwtGuard`** — bất kỳ ai trên Internet cũng đẩy được ảnh lên CDN của dự án mà không cần tài khoản. Đó là băng thông và tiền CDN của mình bị người khác dùng, và là chỗ đẩy nội dung bất kỳ lên tên miền của mình.
  - **Phát hiện khi viết test** `AC-UPLOAD-021` (dự định kiểm "chưa đăng nhập thì 401"), không phải khi đọc code — tôi đã đọc file này vài lần mà không thấy.
  - Đã thêm `@UseGuards(JwtGuard)` + `@ApiBearerAuth()`, và siết `@Throttle` riêng **20/phút** (chặt hơn mức chung 100/phút) vì upload tốn băng thông và tiền CDN.
- Lỗi thứ hai cùng file: không gửi file nào thì `files` là `undefined` → `uploadMultipleImages(undefined)` ném `TypeError` → **`500`**. Người dùng gửi form thiếu ảnh nhận "lỗi máy chủ" và tưởng hệ thống hỏng. Nay trả `400` kèm thông điệp rõ.
- Mã: `ENG-041`, `FR-UPLOAD-007`, `API-008`; `AC-UPLOAD-020…022`
- File: `backend/src/upload/upload.controller.ts`, `backend/test/upload-notify-admin.e2e-spec.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **745 test** đạt; `npm run test:e2e` **130/130** đạt; `npx nest build` đạt
- Commit: `fix(upload): bắt buộc đăng nhập và trả 400 khi thiếu ảnh`
- Còn lại: chưa giới hạn số ảnh theo **tài khoản** mỗi ngày (chỉ theo request)

### Nối tín hiệu EXIF vào điểm gian lận, bịt lỗ rò GPS (`ENG-024`)

- Việc: phần còn lại của `ENG-024`. `readExif()` và `isPhotoFarFromRoom()` đã được viết từ trước nhưng **không nối vào điểm**, nên cả `FR-UPLOAD-007` là code chết: ảnh chụp màn hình và ảnh lấy từ tỉnh khác đều qua máy như ảnh thật.
  - `fraud/photo-signals.ts` `analyzePhotoSignals()` nối vào Rule 7 của `fake-listing.service.ts` (tách ra file riêng vì service đã sát trần 500 dòng, và hai luật này là hàm thuần không cần Prisma). Trọng số `exifMissing: 8`, `photoFarFromRoom: 20` ở `fraud.config.ts`.
  - Chỉ phạt `exifMissing` khi **không ảnh nào** có EXIF: một ảnh có EXIF là đủ chứng minh chủ phòng có ảnh chụp thật, các ảnh còn lại có thể chỉ là ảnh cắt lại. Phạt cả trường hợp một-ảnh-thiếu là phạt oan.
  - Cờ EXIF đi trọn đường: `POST /upload/images` trả thêm `contentHashes` + `exifMissing` → web gửi `imageContentHashes` + `imageExifMissing` → `room_images.contentHash`/`.exifMissing`. Trước đây **cả hai cột luôn rỗng** vì web không nhận hai trường này, nên luật chống trùng ảnh và luật EXIF không bao giờ chạy trên dữ liệu thật.
  - **Bịt lỗ rò dữ liệu cá nhân:** `include: { images: true }` trả **mọi** cột, kể cả `exifLat`/`exifLng` — toạ độ GPS nhà người dùng — ra API công khai, trái `BR-UPLOAD-001`. Nay 8 chỗ trả ảnh dùng `PUBLIC_ROOM_IMAGES` (`rooms/rooms.image-select.ts`, chỉ `id`/`url`/`isPrimary`/`hash`). Không ai thấy lỗi vì dữ liệu vẫn "chạy đúng" — dữ liệu cá nhân chỉ đi ra ngoài âm thầm.
- Mã: `ENG-024`, `FR-UPLOAD-007`; `BR-FRAUD-010`, `BR-FRAUD-011`, `BR-UPLOAD-001`, `BR-FRAUD-008`, `BR-DATA-001`; `AC-FRAUD-020…026`
- File: `backend/src/fraud/{photo-signals.ts,photo-signals.spec.ts,fraud.config.ts,fake-listing.service.ts}`, `backend/src/rooms/{rooms.image-select.ts,rooms.write.ts,rooms.service.ts,rooms.search.ts,dto/room.dto.ts}`, `backend/src/upload/upload.controller.ts`, `frontend/src/lib/api/upload.api.ts`, `frontend/src/app/(main)/post/page.tsx`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **55 suite / 658 test** đạt; `npm run test:e2e` **103/103** đạt; `npx nest build` đạt. Web: `npx tsc --noEmit` đạt, `npm run lint` 0 lỗi, `npm run build` đạt
- Commit: `feat(fraud): chấm gian lận cho hỏi đáp, nối tín hiệu EXIF, thêm chặn người dùng`
- Còn lại: ảnh cũ có `exifMissing = false` mặc định nên không tham gia luật mới. **Cố ý không backfill**: ảnh trên CDN đã `strip_metadata` từ lúc upload, nên không đọc lại được EXIF — backfill chỉ tốn công mà không có dữ liệu.

### Băm nội dung ảnh gốc thay ETag (DeepSeek Harness)

- Việc: `FR-UPLOAD-007` (phần không cần thư viện EXIF) / `ENG-024`. **Lỗ hổng thật đã sửa:** `room_images.hash` đang lưu **ETag của Cloudinary**, sinh trên bản **đã qua transformation** (nén, cắt 1280×720). Nên ảnh chụp lại màn hình, ảnh tải từ tin khác rồi cắt lại, hay bộ ảnh dùng cho nhiều phòng **đều lọt** qua kiểm trùng — vì ETag của chúng khác hoàn toàn. Nay `UploadService` băm **sha256 trên buffer gốc trước khi upload** (`BR-FRAUD-011`), lưu vào `room_images.contentHash`, và luật phát hiện ảnh trùng trong `fake-listing.service.ts` so `contentHash` thay `hash`. Thêm `isTooSmall()` đọc kích thước từ header PNG/JPEG (không cần thư viện xử lý ảnh) để chặn ảnh dưới 400 pixel — ảnh chụp màn hình icon (`BR-UPLOAD-002`). Bật `strip_metadata` khi upload nên GPS/EXIF không bị phơi ra CDN công khai (`BR-UPLOAD-001`).
- Mã: `FR-UPLOAD-007`, `ENG-024`; `BR-FRAUD-011`, `BR-UPLOAD-001`, `BR-UPLOAD-002`, `AC-IMGHASH-001…003`
- File: `backend/prisma/schema.prisma`, migration `20261129000006_add_image_content_hash`, `backend/src/upload/{image-hash.ts,image-hash.spec.ts,upload.service.ts,upload.service.spec.ts}`, `backend/src/fraud/fake-listing.service.ts`, `backend/src/fraud/fake-listing.service.spec.ts`, `backend/src/rooms/{rooms.write.ts,dto/room.dto.ts}`
- Kiểm: migrate 26/26 áp Supabase; `npx jest src/upload` **20/20**; `npm test` 35 suite / **333 test**; `npm run test:e2e` **88/88**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa đọc EXIF** (thời gian chụp, thiết bị, GPS) — cần thư viện đọc EXIF, **phải hỏi chủ dự án trước khi thêm gói** theo luật repo; cột `exifTakenAt`/`exifLat`/`exifLng`/`exifMissing` đã tạo sẵn nhưng chưa có gì ghi vào; (2) nên thêm tín hiệu "ảnh thiếu EXIF" và "ảnh chụp trước tin đăng quá xa" vào `LISTING_WEIGHTS` khi có EXIF; (3) ảnh cũ (đã có trong CSDL trước migration) có `contentHash = NULL` nên **không tham gia** kiểm trùng cho tới khi được tải lại.
