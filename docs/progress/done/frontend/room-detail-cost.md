# Đã làm — frontend — room-detail (chi phí tháng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Màn mặt bằng giá điện nước theo quận (`SCR-ANALYTICS-04`)

- Việc: `GET /analytics/utility-benchmark` đã có từ lâu và **công khai**, nhưng **không có trang nào hiện nó** — người thuê phải tin lời chủ phòng về đơn giá điện nước, đúng thứ mà `FR-MONEY-003` muốn chấm dứt.
  - `/prices/[district]` (server component, công khai): hai thẻ điện/nước với trung vị, khoảng phổ biến, số hộ, kỳ, ngày tính; ô **tự kiểm đơn giá của bạn** (`?price=`).
  - `BR-MONEY-011`: dưới 30 hộ thì backend trả `published: false` và **không kèm số**; web hiện lý do, không tự nội suy, không hiện `0`.
  - **Lối vào** là chỗ dễ bỏ sót nhất: tôi làm xong màn rồi mới nhận ra không có link nào dẫn tới — đúng lỗi vừa sửa cho `/admin/qa`. Đã thêm "Xem mặt bằng cả quận" trong `UtilityBenchmarkLine` ở khối chi phí `/rooms/[id]`.
- Mã: `FR-MONEY-003`, `BR-MONEY-011`, `BR-DATA-009`; `SCR-ANALYTICS-04`, `SCR-ROOM-08`
- File: `frontend/src/app/(main)/prices/[district]/{page.tsx,_components/price-cards.tsx}`, `frontend/src/components/room/utility-benchmark-line.tsx`, `frontend/src/lib/messages/{prices,utility-benchmark}.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt (`ƒ /prices/[district]`); `npm run test:e2e` web **17/17** đạt. Đã mở trên `npm run dev`: `/prices/Quận 1` hiện hai thẻ + "Chưa đủ dữ liệu để công bố"; và đi trọn luồng `/rooms` → chi tiết phòng → "Xem mặt bằng cả quận" → `/prices/…`.
- Commit: `feat(web): màn mặt bằng giá điện nước theo quận`
- Còn lại: dữ liệu `utility_benchmarks` chưa có job tổng hợp (`ENG-031`) nên phần lớn quận sẽ hiện "chưa đủ dữ liệu"; chưa có trang chỉ mục danh sách quận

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
