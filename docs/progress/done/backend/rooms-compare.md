# Đã làm — backend — rooms (so sánh phòng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### So sánh tối đa 4 phòng, báo rõ phòng không còn (DeepSeek Harness)

- Việc: `FR-REC-009` / `ENG-034`. **Bài toán:** người thuê mở 8 tab, tự nhớ giá/diện tích/tiện nghi — không có công cụ so. Đã thêm `GET /rooms/compare?ids=a,b,c,d` và trang `/compare` (`SCR-ROOM-09`) so theo giá, cọc, **tổng chi phí tháng** (`ENG-025`), diện tích, tầng, đánh giá, **thời gian đi làm** (`ENG-032`), tiện nghi, khu vực.
- **`BR-REC-005` — luật quan trọng nhất:** không so tin đã ẩn/xoá, và **phải báo rõ phòng nào không còn** qua `missingIds`. Lặng lẽ bỏ một phòng khiến người dùng tưởng mình chọn 4 mà chỉ thấy 3 — họ sẽ tưởng lỗi giao diện thay vì hiểu tin đã bị gỡ. Vượt quá 4 cũng báo qua `overflowIds`, **không cắt im lặng**.
- **Giữ đúng thứ tự người dùng chọn** chứ không theo thứ tự CSDL trả — nếu không, bảng nhảy cột giữa các lần tải và người dùng so sai.
- **Web không tự tính gì:** tổng chi phí và số phút đi làm do backend trả, để bảng so sánh và trang chi tiết phòng **luôn khớp nhau**.
- Mã: `FR-REC-009`, `ENG-034`; `BR-REC-005`, `AC-COMPARE-001…007`
- File: `backend/src/rooms/{rooms.compare.ts,rooms.compare.spec.ts,rooms.controller.ts,rooms.service.ts}`, `frontend/src/app/(main)/compare/page.tsx`, `frontend/src/lib/messages/compare.ts`, `frontend/src/lib/api/room.api.ts`, `frontend/e2e/compare.spec.ts`
- Kiểm: `npx jest src/rooms/rooms.compare` **16/16**; E2E web **3/3 đạt** (so sánh thật 2 phòng, phòng không tồn tại được báo rõ, trang rỗng hướng dẫn); backend build + eslint sạch; frontend `tsc` + `build` đạt; kiểm API thật: `rooms=3, missing=x-khong-ton-tai`
- Commit: chưa commit
- Còn lại: (1) **chưa có nút "So sánh" trên danh sách `/rooms`** — người dùng phải tự ghép URL `?ids=`; cần thêm checkbox chọn + lưu `localStorage`; (2) chưa đánh dấu **ô tốt nhất** (giá thấp nhất, gần nhất) như spec ghi; (3) chưa có nút chia sẻ link (link đã chia sẻ được vì trạng thái nằm trong URL).
