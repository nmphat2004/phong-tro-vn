# Đã làm — backend — upload (băm nội dung ảnh)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Băm nội dung ảnh gốc thay ETag (DeepSeek Harness)

- Việc: `FR-UPLOAD-007` (phần không cần thư viện EXIF) / `ENG-024`. **Lỗ hổng thật đã sửa:** `room_images.hash` đang lưu **ETag của Cloudinary**, sinh trên bản **đã qua transformation** (nén, cắt 1280×720). Nên ảnh chụp lại màn hình, ảnh tải từ tin khác rồi cắt lại, hay bộ ảnh dùng cho nhiều phòng **đều lọt** qua kiểm trùng — vì ETag của chúng khác hoàn toàn. Nay `UploadService` băm **sha256 trên buffer gốc trước khi upload** (`BR-FRAUD-011`), lưu vào `room_images.contentHash`, và luật phát hiện ảnh trùng trong `fake-listing.service.ts` so `contentHash` thay `hash`. Thêm `isTooSmall()` đọc kích thước từ header PNG/JPEG (không cần thư viện xử lý ảnh) để chặn ảnh dưới 400 pixel — ảnh chụp màn hình icon (`BR-UPLOAD-002`). Bật `strip_metadata` khi upload nên GPS/EXIF không bị phơi ra CDN công khai (`BR-UPLOAD-001`).
- Mã: `FR-UPLOAD-007`, `ENG-024`; `BR-FRAUD-011`, `BR-UPLOAD-001`, `BR-UPLOAD-002`, `AC-IMGHASH-001…003`
- File: `backend/prisma/schema.prisma`, migration `20261129000006_add_image_content_hash`, `backend/src/upload/{image-hash.ts,image-hash.spec.ts,upload.service.ts,upload.service.spec.ts}`, `backend/src/fraud/fake-listing.service.ts`, `backend/src/fraud/fake-listing.service.spec.ts`, `backend/src/rooms/{rooms.write.ts,dto/room.dto.ts}`
- Kiểm: migrate 26/26 áp Supabase; `npx jest src/upload` **20/20**; `npm test` 35 suite / **333 test**; `npm run test:e2e` **88/88**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa đọc EXIF** (thời gian chụp, thiết bị, GPS) — cần thư viện đọc EXIF, **phải hỏi chủ dự án trước khi thêm gói** theo luật repo; cột `exifTakenAt`/`exifLat`/`exifLng`/`exifMissing` đã tạo sẵn nhưng chưa có gì ghi vào; (2) nên thêm tín hiệu "ảnh thiếu EXIF" và "ảnh chụp trước tin đăng quá xa" vào `LISTING_WEIGHTS` khi có EXIF; (3) ảnh cũ (đã có trong CSDL trước migration) có `contentHash = NULL` nên **không tham gia** kiểm trùng cho tới khi được tải lại.
