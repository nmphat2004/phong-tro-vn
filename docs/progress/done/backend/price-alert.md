# Đã làm — backend — rooms (cảnh báo giảm giá)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Cảnh báo giảm giá, và tuỳ chọn thông báo có tác dụng thật (DeepSeek Harness)

- Việc: `FR-MONEY-002` / `ENG-027`. **Bài toán:** người đang tìm phòng phải mở lại trang mỗi ngày để xem chủ có hạ giá không — không ai làm vậy, nên giá giảm mà không ai biết. Đã thêm loại thông báo `ROOM_PRICE_DROPPED`; `updateRoom` so giá cũ/mới và báo cho **mọi người đã lưu tin** (`SavedRoom`).
- **Sửa lỗi chặn đã ghi trước đó — tuỳ chọn thông báo là lời hứa suông:** `NotificationPreference` có trong CSDL và có API đổi, nhưng `NotificationsService.create()` **không kiểm** — người dùng tắt thông báo vẫn nhận đủ. Nay có bảng ánh xạ `PREFERENCE_BY_TYPE` (một chỗ duy nhất) và `create()` trả `null` khi người dùng đã tắt loại đó. **Thông báo gian lận không bị chặn** — đó là việc của hệ thống, không phải tiếp thị.
- **Ngưỡng nhiễu 1%:** chủ sửa 3.500.000 thành 3.499.000 không đáng đánh thức ai; báo những thay đổi vụn sẽ làm người ta tắt thông báo, rồi **bỏ lỡ lần giảm thật**. Nội dung thông báo nêu **số tiền giảm** chứ không chỉ nói "đã giảm".
- Một người nhận lỗi **không** làm hỏng việc báo cho người khác; lỗi ghi log kèm `roomId`.
- Mã: `FR-MONEY-002`, `ENG-027`; `AC-PRICE-010…013`, `AC-NOTIF-001…003`
- File: `backend/prisma/schema.prisma`, migration `20261129000012_add_price_drop_notification`, `backend/src/rooms/{rooms.price-alert.ts,rooms.price-alert.spec.ts,rooms.write.ts,rooms.service.ts,rooms.module.ts}`, `backend/src/notifications/{notifications.service.ts,notifications.service.spec.ts}`
- Kiểm: migrate 32/32 áp Supabase; `npx jest src/rooms/rooms.price-alert` **13/13**, `src/notifications` **6/6**; `npm test` 41 suite / **452 test**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` + `npm run build` sạch
- Commit: chưa commit
- Còn lại: (1) **web chưa có màn tuỳ chọn thông báo** — người dùng chưa tắt/bật được qua giao diện (API sẵn); (2) `NotificationType` mới chỉ dùng cho giảm giá, chưa báo khi tin được duyệt/ẩn cho người lưu tin; (3) chưa có E2E API cho luồng giảm giá.

### Thêm hai gói theo yêu cầu: `@nestjs/schedule` và `exifr` (DeepSeek Harness)

- Việc: người dùng đồng ý thêm gói cho hai việc đã ghi chặn: **cron job** (`@nestjs/schedule` `6.0.1`) và **đọc EXIF** (`exifr` `7.1.3`), cả hai ghim phiên bản chính xác theo luật repo.
- `exifr` đã dùng thật ngay trong `FR-UPLOAD-007`: `readExif()` đọc `DateTimeOriginal`, `CreateDate`, GPS **trước khi nén**; `UploadService` trả thêm `exifTakenAt`/`exifLat`/`exifLng`/`exifMissing`. `distanceKm()` + `isPhotoFarFromRoom()` cho tín hiệu "ảnh chụp cách địa chỉ tin quá 50 km" (`BR-FRAUD-010`). `BR-UPLOAD-001`: GPS **chỉ dùng nội bộ**, ảnh trên CDN đã `strip_metadata`.
- Ảnh không đọc được EXIF thì trả `missing: true`, **không ném lỗi** — nhiều điện thoại xoá EXIF khi chia sẻ, ảnh vẫn có thể là thật.
- Mã: `FR-UPLOAD-007`, `BR-FRAUD-010`, `BR-UPLOAD-001`, `AC-EXIF-001/002`
- File: `backend/package.json`, `docs/tech-stack.md`, `backend/src/upload/{image-hash.ts,image-hash.spec.ts,upload.service.ts,upload.service.spec.ts}`
- Kiểm: `npx jest src/upload` **29/29**
- Còn lại: **chưa nối** `isPhotoFarFromRoom`/`exifMissing` vào trọng số gian lận — cần thêm hai tín hiệu vào `LISTING_WEIGHTS`; chưa có fixture ảnh JPEG thật để test đọc EXIF thành công (test hiện kiểm nhánh thiếu EXIF và phân rã an toàn).
