# Đã làm — frontend — lease

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Khối hoá đơn điện nước trên trang hợp đồng (DeepSeek Harness)

- Việc: thêm `InvoiceList` vào `/lease/[contractId]`: mỗi hoá đơn hiện tháng, tiền điện, tiền nước, tổng, và nút **"Đã đối chiếu"**. Nhãn trạng thái nói theo **góc nhìn người đang xem** ("Bạn cần đối chiếu" / "Chờ bên kia đối chiếu" / "Cả hai bên đã đối chiếu") — trước đó tôi viết "Chờ người thuê đối chiếu" hiện ngay với chính người thuê, vô nghĩa. Panel ghi chỉ số trên `/dashboard` cũng thêm ô **chọn hợp đồng** để gắn chỉ số, nhờ đó người thuê mới xem được.
- Mã: `FR-LEASE-003`; `SCR-MONEY-04`, `ADR-019`, `BR-MONEY-002`
- File: `frontend/src/components/room/invoice-list.tsx`, `frontend/src/components/room/meter-reading-panel.tsx`, `frontend/src/lib/api/{lease.api.ts,room.api.ts}`, `frontend/src/lib/messages/lease.ts`, `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/e2e/lease.spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 17 route; E2E web **15/15 đạt** — ca mới: người thuê thấy hoá đơn `192.500`, nhãn "Bạn cần đối chiếu", bấm đối chiếu thì chuyển "Chờ bên kia đối chiếu"
- Commit: chưa commit
- **Lỗi đã sửa trong lúc làm**: hai lần test E2E báo hỏng mà nguyên nhân **không phải code** — lần đầu backend chưa được build lại (route hoá đơn chưa có trong `dist`, trả 404), lần sau tôi kỳ vọng sai nhãn trạng thái. Bài học: sau khi thêm route mới phải `nest build` rồi khởi động lại backend trước khi chạy E2E.
- Còn lại: chưa có nút **lập** hoá đơn trên web (API đã có, hiện lập qua API); chưa xuất hoá đơn PDF.


### Trang hợp đồng thuê (DeepSeek Harness)

- Việc: màn `SCR-MONEY-01` ở `/lease/[contractId]`. Hiện các bên (Bên A/B), thông tin phòng, thời hạn, giá thuê và tiền cọc kèm đơn vị, điều khoản riêng, danh sách phụ lục; nút **"Xác nhận đã ký"** (chỉ hiện khi hợp đồng còn `DRAFT` và mình chưa xác nhận) và nút **"Tải PDF"** (gọi blob, tạo link tải). Câu miễn trừ pháp lý và câu "không giữ tiền cọc" hiện cuối trang.
- Mã: `FR-LEASE-001`; `SCR-MONEY-01`, `ADR-019`, `BR-LEASE-004`, `BR-LEASE-007`
- File: `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/src/lib/api/lease.api.ts`, `frontend/src/lib/messages/lease.ts`, `frontend/e2e/lease.spec.ts`, `docs/frontend/screen-map.md`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 17 route; E2E web **13/13 đạt** (2 ca mới: chủ phòng mở hợp đồng thấy đủ mục + tiền `3.500.000` + câu miễn trừ; người lạ mở hợp đồng không tồn tại thì thấy thông báo chứ không trắng trang)
- Commit: chưa commit
- **Lỗi đã sửa trong lúc làm**: lần đầu đọc `params.id` trong khi route là `[contractId]` → `undefined`, trang luôn hiện "không tìm thấy" dù API trả 200. Đã đổi sang `params.contractId`. Nếu sau này đổi tên thư mục route thì phải đổi cả khoá đọc `params`.
- Còn lại: chưa có form **tạo** hợp đồng trên web (hiện tạo qua API) — cần thêm vào `SCR-DASH-01`.
