# Đã làm — backend — recommendation (lưu tìm kiếm)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Lưu bộ lọc và cảnh báo phòng mới, gộp một lần mỗi ngày (DeepSeek Harness)

- Việc: `FR-REC-008` / `ENG-035`. **Bài toán:** người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng **bị người khác lấy trước** — họ chỉ biết khi đã muộn. Đã thêm bảng `saved_searches` (`filters` JSONB, `notifyEnabled`, `lastNotifiedAt`), API `GET/POST/DELETE /saved-searches`, `PUT /saved-searches/:id/toggle`, và nối vào **job đêm** đã có.
- **`BR-REC-003` — gộp, tối đa một lần/ngày/bộ lọc:** job kiểm `lastNotifiedAt` với `NOTIFY_COOLDOWN_MS = 24h`; thông báo **gộp N phòng vào một câu** thay vì bắn từng cái. Báo riêng từng phòng sẽ làm người ta tắt thông báo ngay ngày đầu, và rồi bỏ lỡ luôn.
- **`BR-REC-004`:** `filtersToWhere()` luôn gắn `status: 'AVAILABLE'` — **không báo tin `PENDING`** chưa duyệt, nếu không người dùng sẽ thấy tin có thể bị gỡ.
- **Danh sách trắng trường lọc:** `filters` là JSONB; cho lưu tuỳ ý thì sẽ có người nhét dữ liệu lạ, rồi job đọc lên và **hỏng im lặng**. Chỉ 13 trường của `SearchRoomDto` được lưu.
- **Bộ lọc rỗng bị chặn:** bộ lọc trống khớp **mọi tin** → cảnh báo bắn mỗi ngày và vô dụng.
- Tối đa **20 bộ lọc**/người: nhiều hơn thì không ai đọc hết thông báo, và mỗi bộ lọc là một lần quét toàn bảng tin mỗi ngày.
- Job cảnh báo chạy trong `try` riêng — một bộ lọc hỏng không làm hỏng cả job đêm.
- Mã: `FR-REC-008`, `ENG-035`; `BR-REC-003`, `BR-REC-004`, `AC-SEARCH-001…006`
- File: `backend/prisma/schema.prisma`, migration `20261129000015_add_saved_searches`, `backend/src/recommendation/{saved-search.ts,saved-search.spec.ts,saved-search.service.ts,saved-search.controller.ts,recommendation.module.ts}`, `backend/src/trust/maintenance.job.ts`, `frontend/src/components/profiles/saved-searches.tsx`, `frontend/src/components/room/save-search-block.tsx`, `frontend/src/lib/messages/saved-search.ts`, `frontend/src/app/(main)/profile/page.tsx`
- Kiểm: migrate 35/35 áp Supabase; `npx jest src/recommendation/saved-search` **27/27**; `npm test` 48 suite / **565 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- Còn lại: (1) **nút "Lưu bộ lọc này" chưa gắn vào `/rooms`** — trang đó đã 846 dòng, **vượt trần 500** nên không được thêm code (luật repo); phải tách `WEB-002` trước. Hiện người dùng lưu được qua API và quản lý trong tab `/profile?tab=searches`; (2) chưa có E2E cho luồng cảnh báo (job đêm chạy theo lịch, khó test qua HTTP); (3) `sameFiltiders()` đã viết nhưng **chưa dùng** để chặn lưu trùng bộ lọc.
