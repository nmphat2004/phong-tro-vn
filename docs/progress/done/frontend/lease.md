# Đã làm — frontend — lease

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Xem trước ảnh hiện trạng trong phiếu sửa chữa

- Việc: `ImageUploader` đã cho tải ảnh lên, nhưng **phiếu đã gửi** chỉ hiện số lượng — hai bên vẫn phải mở link ra xem. Ảnh hiện trạng là bằng chứng chính khi tranh chấp "sửa rồi hay chưa", nên nó phải nhìn thấy được ngay trong phiếu.
  - `TicketRow` hiện ảnh thu nhỏ 64×64, bấm vào mở ảnh gốc ở tab mới (`rel="noopener noreferrer"`).
  - Chỉ render khi có ảnh — phiếu không ảnh không bị chừa khoảng trống.
- Mã: `BR-LEASE-009`, `FR-LEASE-004`; `SCR-LEASE-01`
- File: `frontend/src/components/room/ticket-list.tsx`, `frontend/src/lib/messages/lease-lifecycle.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt; `npm run test:e2e` web **17/17** đạt
- Commit: `feat(reviews): báo người viết khi câu hỏi/đáp được duyệt`
- Còn lại: chưa có xem ảnh dạng lightbox (bấm là mở tab mới)

### Tải ảnh hiện trạng trong phiếu sửa chữa

- Việc: `openTicket` đã nhận `imageUrls` từ trước nhưng form **không có ô nào** để nhập — API có tham số mà không ai truyền. Ảnh hiện trạng là bằng chứng mạnh nhất khi tranh chấp "sửa rồi hay chưa".
  - Dùng lại `ImageUploader` (đã làm cho biên bản nhận phòng), tối đa 4 ảnh, không bắt dán link.
  - Gửi `imageUrls` chỉ khi có ảnh — `undefined` thay vì `[]` để không ghi mảng rỗng vào CSDL.
- Mã: `BR-LEASE-009`, `FR-LEASE-004`; `SCR-LEASE-01`
- File: `frontend/src/components/room/ticket-list.tsx`, `frontend/src/lib/messages/lease-lifecycle.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt; `npm run test:e2e` 17/17 đạt. Đã mở `/lease/[contractId]` bằng tài khoản **người thuê** thật, bấm "Mở phiếu sửa chữa": hiện mục "Ảnh hiện trạng" + nút "Tải ảnh hiện trạng".
- Commit: `feat(web): tải ảnh hiện trạng trong phiếu sửa chữa`
- Còn lại: chưa có xem trước ảnh đã đính kèm **trong phiếu đã gửi** (chỉ hiện số lượng) — `TicketList` mới đếm `imageUrls.length`.

### Tải ảnh trực tiếp trong biên bản nhận phòng (`ImageUploader`)

- Việc: form biên bản nhận phòng nhận **link** ảnh. Người dùng thật không có link — ảnh nằm trong điện thoại. Nghĩa là phần "đính kèm bằng chứng" (`BR-LEASE-009`) trên giấy thì có, trên thực tế không ai dùng được.
  - `components/common/image-uploader.tsx`: chọn ảnh từ máy → `uploadImage()` (Cloudinary) → trả link; hiện ảnh thu nhỏ kèm nút xoá; đếm `n/max`; chặn khi đủ số.
  - Lỗi upload hiện **nguyên văn** thông điệp backend để người dùng biết phải chụp lại (ảnh quá nhỏ bị `BR-UPLOAD-002` từ chối).
  - Reset `input.value` sau mỗi lần chọn — không reset thì chọn lại đúng file vừa xoá sẽ không kích hoạt `onChange`.
- Mã: `BR-LEASE-009`, `BR-UPLOAD-002`, `FR-UPLOAD-007`; `SCR-MONEY-03`
- File: `frontend/src/components/common/image-uploader.tsx`, `frontend/src/components/room/move-in-create-form.tsx`, `frontend/src/lib/messages/{upload,lease-lifecycle}.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt; `npm run test:e2e` 17/17 đạt. Đã mở `/lease/[contractId]` trên `npm run dev`: chọn tình trạng "Hư hỏng" thì hiện nút "Tải ảnh hư hỏng" + "0/4 ảnh", **không còn** ô dán link.
- Commit: `feat(web): tải ảnh trực tiếp trong biên bản nhận phòng`
- Còn lại: phiếu sửa chữa chưa có ô tải ảnh (API `imageUrls` đã nhận) — cùng `ImageUploader` nhưng chưa nối.

### Gắn các khối đã viết nhưng chưa nối, thêm form còn thiếu (lead)

- Việc: nối khối đã viết xong nhưng chưa có chỗ gắn, và bù các form còn thiếu.
  - **Form TẠO biên bản nhận phòng** — `move-in-create-form.tsx` (`FR-LEASE-002`). Trước đây chỉ có khối **xem** nên chủ phòng phải gọi API bằng tay mới lập được, tính năng coi như không dùng được. Nhập từng khu vực + tình trạng + số điện/nước đầu kỳ; tình trạng khác "Tốt" thì hiện ô nhập link ảnh, vì `BR-LEASE-009` đòi ảnh làm bằng chứng khi trừ cọc.
  - **Form LẬP tất toán** — `settlement-create-form.tsx` (`FR-LEASE-005`). **Chặn ngay trên web khi chưa có biên bản nhận phòng đã hai bên xác nhận** (`BR-LEASE-005`), kèm lý do, thay vì để người dùng bấm rồi nhận `400`. Tiền do server tính; web chỉ gửi số nợ và các khoản hư hỏng dạng chuỗi thập phân.
  - **`SCR-DASH-02`** — `ticket-queue-block.tsx` trên `/dashboard`: gom phiếu còn cần chủ xử lý (`OPEN`/`ACKED`/`IN_PROGRESS`/`DISPUTED`) về một chỗ, cờ quá hạn **do backend tính** kèm số giờ (`BR-LEASE-012`). Trước đây chủ phải mở từng hợp đồng mới biết có phiếu khẩn 24 giờ đã quá hạn.
- Mã: `FR-LEASE-002`, `FR-LEASE-005`, `FR-LEASE-004`; `BR-LEASE-003`, `BR-LEASE-005`, `BR-LEASE-009`, `BR-LEASE-012`; `SCR-MONEY-03`, `SCR-MONEY-05`, `SCR-DASH-02`
- File: `frontend/src/components/room/{move-in-create-form,settlement-create-form,ticket-queue-block}.tsx`, `frontend/src/lib/messages/lease-lifecycle.ts`, `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/src/app/(main)/dashboard/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt. Đã mở trên `npm run dev` bằng tài khoản chủ trọ thật: `/lease/[contractId]` thấy form "Lập biên bản nhận phòng" và lời nhắc chặn lập tất toán khi biên bản chưa xong; `/dashboard` thấy khối "Phiếu sửa chữa đang chờ bạn".
- Commit: `feat(web): nối khối lưu bộ lọc, lập biên bản/tất toán, khai chi phí, hàng chờ phiếu và khiếu nại`
- Còn lại: (1) form biên bản nhận ảnh bằng **link** chứ chưa tải ảnh trực tiếp; (2) chưa có form **tạo hợp đồng** trên web (hiện tạo qua API); (3) hoá đơn chưa có màn lập.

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
