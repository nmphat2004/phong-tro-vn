# Đã làm — frontend — home & tìm phòng

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Nút lưu bộ lọc tìm kiếm trên `/rooms` (lead)

- Việc: gắn `SaveSearchBlock` (`FR-REC-008`) vào `/rooms`, ngay dưới thanh lọc; chỉ hiện khi đã đăng nhập. Trước đó khối đã viết xong nhưng **chưa có chỗ gắn** nên tính năng lưu tìm kiếm coi như không tồn tại với người dùng.
  - Gửi **nguyên bộ lọc đang áp dụng** (từ khoá, giá, diện tích, quận/phường, tiện nghi, loại phòng, sắp xếp) nhưng **không** gửi `page`/`layout` — hai thứ đó không phải tiêu chí tìm, gửi vào thì bộ lọc đã lưu sẽ kèm số trang vô nghĩa.
  - Web **không** tự quyết khi nào báo phòng mới: `BR-REC-003` (một lần/ngày, gộp nhiều phòng) do job đêm và service backend lo.
- Mã: `FR-REC-008`; `BR-REC-003`, `BR-REC-004`; `SCR-ROOM-02`
- File: `frontend/src/app/(main)/rooms/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt. Đã mở trên `npm run dev`: `/rooms` với tài khoản đã đăng nhập thấy khối lưu bộ lọc; với khách chưa đăng nhập thì **không** hiện.
- Còn lại: chưa kiểm job gửi thông báo bằng dữ liệu thật. Danh sách bộ lọc đã lưu **đã có** từ trước ở tab `/profile?tab=searches` (`components/profiles/saved-searches.tsx`) — ghi chú cũ trong mục này nói thiếu là sai.

### Chuyển `src/data/data.ts` sang `src/lib/catalog/` và tách `rooms/page.tsx` (Antigravity)

- Việc: tách `src/data/data.ts` thành `src/lib/catalog/{districts,price-ranges,room-types,index}.ts` và xóa `data.ts` (`WEB-008`); tách `rooms/page.tsx` (808 dòng) xuống còn < 300 dòng với `_components/{rooms-constants.ts,district-ward-modal.tsx,rooms-filter-dropdown.tsx,rooms-filter-bar.tsx}`, gắn `// SCR:ROOM-02` (`WEB-002`).
- Mã: `WEB-008`, `WEB-002`; `SCR-ROOM-01`, `SCR-ROOM-02`, `FR-ROOM-003`, `PIT-203`, `PIT-211`
- File: `frontend/src/lib/catalog/*`, `frontend/src/app/(main)/page.tsx`, `frontend/src/app/(main)/rooms/page.tsx`, `frontend/src/app/(main)/rooms/_components/*`, `frontend/AGENTS.md`
- Kiểm: `npx eslint` các file đã sửa đạt (0 lỗi); `npm run build` trong `frontend/` đạt (exit 0)
- Commit: chưa commit
- Còn lại: `WEB-002` còn `post/page.tsx`, `post/[id]/page.tsx`, `rooms/[id]/page.tsx`, `chat/page.tsx`; chưa mở trình duyệt kiểm trực tiếp trên `npm run dev`
