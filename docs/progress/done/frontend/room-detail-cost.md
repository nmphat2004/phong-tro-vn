# Đã làm — frontend — room-detail (chi phí tháng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Khối chi phí mỗi tháng hiện KHOẢNG (DeepSeek Harness)

- Việc: nối web vào `GET /rooms/:id/cost-breakdown` (`ENG-025`). Khối cũ trên `/rooms/[id]` tự cộng tiền thuê + cọc rồi ghi **"Tổng cộng"** — người thuê đọc xong tưởng đó là toàn bộ tiền nhà mỗi tháng, trong khi điện/nước/internet/gửi xe hoàn toàn không có trong đó. Đây là hiểu nhầm **gây thiệt cho người dùng**, nên thay cả khối.
- Khối mới `RoomCostBreakdown`: hiện **khoảng** `low – high` (không một con số, `BR-MONEY-007`), mốc "mức vừa", từng khoản kèm **đơn vị ngay cạnh số** (`BR-MONEY-004`), phí trả **một lần** tách riêng khỏi tổng tháng (`BR-MONEY-008`), câu giải thích giả định, và cảnh báo khoản tin **chưa khai**. Có nút tăng/giảm **số người** để khoảng tiền đổi theo.
- **Web không tự cộng tiền** — backend đã cộng đúng đơn vị; web chỉ hiển thị (đúng luật `frontend/AGENTS.md`).
- Mã: `FR-MONEY-001`; `SCR-ROOM-08`, `BR-MONEY-004`, `BR-MONEY-007`, `BR-MONEY-008`, `AC-COST-005`, `AC-COST-006`
- File: `frontend/src/app/(main)/rooms/[id]/_components/room-cost-breakdown.tsx`, `frontend/src/app/(main)/rooms/[id]/_components/room-summary.tsx`, `frontend/src/lib/api/room.api.ts`, `frontend/src/lib/messages/room-cost.ts`, `frontend/e2e/room-detail.spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt; E2E web **17/17 đạt** — 2 ca mới: khối hiện khoảng + giả định + đơn vị, và nút số người hoạt động; ca cũ kiểm khối vẫn **không** còn nhãn "Khi nhận phòng" gây hiểu nhầm
- Commit: chưa commit
- **Lỗi tự gây, đã sửa:** E2E hỏng vì tôi quên `nest build` sau khi thêm route — `dist` không có `rooms.cost.service.js` nên API trả 404. Đây **lần thứ hai** trong phiên; đã là bẫy có thật, nên ghi vào [pitfalls/backend.md](../../../pitfalls/backend.md) nếu lặp lại lần nữa.
- Còn lại: **chưa có form** để chủ phòng khai các khoản chi phí (chỉ có `PUT /rooms/:id/costs`); mức dùng giả định chưa đổi được theo vùng.
