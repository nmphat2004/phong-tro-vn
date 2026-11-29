# Đã làm — frontend — post

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Hiện hạn mức đăng tin trên `/post` (`FR-ROOM-011`)

- Việc: backend chặn `409` khi vượt hạn mức (`BR-ROOM-012`) nhưng web **không hiện hạn mức ở đâu cả**. Chủ phòng điền hết form 4 bước rồi mới bị từ chối ở bước cuối, và không biết vì sao.
  - `_components/post-quota-banner.tsx`: hiện "Hạn mức tin đang đăng: 2/3 — còn 1" **trước** khi bắt đầu điền. Hết hạn mức thì đổi sang màu cảnh báo kèm hướng xử lý (xác minh để nâng lên 10, hoặc ẩn/đánh dấu đã cho thuê một tin cũ).
  - Đếm do **backend** làm (`GET /rooms/quota`), web không tự suy từ danh sách tin — danh sách đó có thể đang tải hoặc đang lọc dở, và điều kiện đếm (chỉ `AVAILABLE` + `PENDING`) nằm ở `rooms.quota.ts`.
  - Thêm `getRoomQuota` + kiểu `RoomQuota` vào `room.api.ts`.
- Mã: `FR-ROOM-011`, `ENG-023`; `BR-ROOM-012`, `LC-009`; `SCR-ROOM-04`
- File: `frontend/src/app/(main)/post/_components/post-quota-banner.tsx`, `frontend/src/app/(main)/post/page.tsx`, `frontend/src/lib/api/room.api.ts`, `frontend/src/lib/messages/auth.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt. Đã mở `/post` trên `npm run dev` bằng tài khoản chủ trọ thật (đang dùng 2/3 tin): banner hiện đúng "2/3 — còn 1" kèm lời nhắc xác minh.
- Commit: `feat(web): hiện hạn mức đăng tin trên /post`
- Còn lại: hạn mức 10 chỉ đạt được qua xác minh **email** (`ENG-039`), chưa phải số điện thoại như `LC-009` mô tả.

### Tách nốt `/post` và `/post/[id]`, gắn khối soạn nháp + hỏi đáp (lead)

- Việc: đợt 2 của `WEB-002` — hai file cuối cùng còn vượt trần.
  - `/post` 517 → **395 dòng**: tách `step-indicator.tsx` (thanh 4 bước), `step-description.tsx` (bước 2: mô tả + tiện nghi + quy định), `post-tips-panel.tsx` (cột mẹo, gom bảng mẹo theo bước thay vì 4 khối JSX lặp), và đưa hai danh mục viết cứng (`roomTypes`, `amenitiesList`) ra `src/lib/catalog/room-form.ts` theo luật "danh mục tĩnh đặt ở `src/lib/catalog/`".
  - `/post/[id]` 748 → **395 dòng**: tách `edit-step-basics.tsx` (bước 1, có ô dán link Google Maps riêng `edit-gmaps-url` để không đụng id với `/post`), `edit-step-images.tsx` (bước 3), `edit-tips-panel.tsx`, `edit-form-types.ts` (`EditUploadedImage`, `EDIT_STEPS`). Bước 2 dùng lại `step-description.tsx`, thanh bước dùng lại `step-indicator.tsx`, schema dùng lại `room-form-schema.ts` — xoá bản `zod` và `toMoneyString` chép tay trong trang sửa tin.
  - Gắn khối đã viết nhưng chưa nối: `DraftFromImagesPanel` (`FR-ROOM-012`, việc `ENG-038`) vào bước 3 cả hai trang; `ReviewQaBlock` (`FR-REVIEW-011`, việc `ENG-037`) dưới mỗi đánh giá ở `/rooms/[id]`, chỉ người viết đánh giá hoặc chủ phòng thấy nút trả lời.
  - `/rooms/[id]` 501 → **343 dòng**: tách `room-owner-card.tsx` (thẻ chủ phòng: online, hiện số hai bước, nhắn tin, lưu, báo xấu) và `room-mobile-action-bar.tsx` (thanh đáy cho điện thoại) — trong đó sửa luôn một lỗi: nút lưu ở thanh mobile trước đây không kiểm đăng nhập, khách bấm vào chỉ nhận lỗi mạng; nay đẩy sang `/login` kèm thông báo như nút ở cột phải (`BR-DATA-004` cùng tinh thần).
- Mã: `WEB-002`; `FR-ROOM-012`, `FR-REVIEW-011`, `FR-ROOM-006`; `BR-ROOM-013`, `BR-ROOM-014`, `BR-DATA-011`, `BR-DATA-004`, `BR-FRAUD-011`, `BR-ROOM-004`
- File: `frontend/src/app/(main)/post/page.tsx`, `frontend/src/app/(main)/post/[id]/page.tsx`, `frontend/src/app/(main)/rooms/[id]/page.tsx`, `frontend/src/app/(main)/post/_components/{step-indicator,step-description,post-tips-panel,room-form-schema}.tsx`, `frontend/src/app/(main)/post/[id]/_components/{edit-step-basics,edit-step-images,edit-tips-panel,edit-form-types}.tsx`, `frontend/src/app/(main)/rooms/[id]/_components/{room-owner-card,room-mobile-action-bar,room-reviews-section}.tsx`, `frontend/src/lib/catalog/room-form.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi (16 cảnh báo có sẵn từ trước, giảm từ 18); `npm run build` đạt 20 route; quét toàn bộ `src/` không còn file nào > 500 dòng; đã mở `/rooms/[id]` trên `npm run dev` ở **cả hai** trạng thái (chủ tin thấy "Quản lý tin đăng"/"Chỉnh sửa phòng", khách thấy "Hiện số điện thoại" → bấm thì lộ số, nút "Lưu phòng" hiện) và `/post/[id]` với tài khoản chủ trọ
- Commit: `refactor(web): tách form đăng/sửa tin, gắn khối soạn nháp và hỏi đáp`
- Còn lại: `review-qa-block.tsx` chỉ hiện câu hỏi đã duyệt theo BE; chưa có màn admin duyệt hỏi đáp riêng (đang chung hàng đánh giá theo `BR-ADMIN-007`)

### Tách `/post` thành component con (DeepSeek Harness)

- Việc: tách `page.tsx` 1.081 dòng thành bốn tệp trong `_components/`: `room-form-schema.ts` (schema `zod`, `toMoneyString`, kiểu `UploadedImage`), `sortable-image-item.tsx` (ô ảnh kéo-thả), `step-images.tsx` (bước 3: tải và sắp xếp ảnh, tự quản `DndContext`), `step-basics.tsx` (bước 1: thông tin cơ bản, dán link Google Maps, toạ độ), `step-preview.tsx` (bước 4: xem trước + gợi ý giá AI). Hai `Intl.NumberFormat('vi-VN')` trong khối gợi ý giá thay bằng `formatMoney`.
- Mã: `WEB-002`; `SCR-ROOM-04`, `BR-ROOM-001`, `BR-ROOM-002`, `BR-PRICE-007`, `BR-MONEY-002`, `PIT-203`, `PIT-206`
- File: `frontend/src/app/(main)/post/page.tsx`, `frontend/src/app/(main)/post/_components/{room-form-schema,sortable-image-item,step-images,step-basics,step-preview}.tsx`
- Kiểm: `page.tsx` 1.081 → 516 dòng; `npx tsc --noEmit` exit 0; `npx eslint` hai thư mục 0 error 0 warning; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: bước 2 (mô tả + tiện nghi) vẫn nằm trong `page.tsx`; chưa mở `npm run dev` bấm thử luồng đăng tin
