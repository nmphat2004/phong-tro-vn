# Đã làm — frontend — lease (phiếu sửa chữa)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Khối biên bản nhận phòng và tất toán trên trang hợp đồng (DeepSeek Harness)

- Việc: nối web cho `FR-LEASE-002` và `FR-LEASE-005`. Trang `/lease/[contractId]` thêm hai khối:
  - `MoveInReportBlock` (SCR-MONEY-03): từng khu vực + tình trạng + **số ảnh**, chỉ số điện/nước đầu kỳ, nút **xác nhận** của mỗi bên. `BR-LEASE-005`: hiện rõ "chỉ khi cả hai xác nhận mới dùng làm căn cứ trừ cọc" thay vì để người dùng tự đoán.
  - `SettlementBlock` (SCR-MONEY-05): cọc, nợ, hư hỏng, **số trả lại**, cảnh báo **phần còn nợ** khi tổng trừ vượt cọc, nút xác nhận của mỗi bên.
- **Web không tự tính tiền** — backend tính và đã bảo đảm `refundAmount` không âm; web tính riêng `outstanding` **chỉ để hiển thị** phần còn nợ (backend không trả cột đó). Nếu backend từ chối vì còn khiếu nại mở (`BR-LEASE-013`), web hiện **nguyên văn** thông điệp đó thay vì nuốt.
- Mã: `FR-LEASE-002`, `FR-LEASE-005`; `SCR-MONEY-03`, `SCR-MONEY-05`, `BR-LEASE-003`, `BR-LEASE-005`, `BR-LEASE-009`, `BR-LEASE-013`
- File: `frontend/src/components/room/move-in-report-block.tsx`, `frontend/src/components/room/settlement-block.tsx`, `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `docs/frontend/screen-map.md`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt; E2E web **18/18 đạt**
- Commit: chưa commit
- Còn lại: (1) **chưa có form tạo** biên bản và **form lập** tất toán trên web (API sẵn) — hiện phải gọi API; (2) chưa có E2E riêng cho hai khối này (chỉ tsc + build + E2E chung của trang).

### Khối phiếu sửa chữa trong trang hợp đồng (DeepSeek Harness)

- Việc: nối web vào `FR-LEASE-004`. Trước đây người thuê chỉ nhắn chat "hỏng máy lạnh" — **không trạng thái, không hạn, không ai phụ trách**. Nay trang `/lease/[contractId]` có khối `TicketList`: người thuê mở phiếu (tiêu đề, mô tả, mức độ); chọn **mức khẩn thì hiện ngay cảnh báo "chủ phòng phải phản hồi trong 24 giờ"**; danh sách phiếu hiện trạng thái, nhãn mức độ, và **cờ quá hạn kèm số giờ trễ**.
- **Nút theo vai:** chủ phòng thấy "Nhận việc" → "Bắt đầu sửa" → "Đã sửa xong"; người thuê không thấy các nút đó (không tự nói đã sửa xong) nhưng thấy **"Mở tranh chấp"** — đúng quyền của họ.
- Web **không tự tính hạn** và không tự quyết chuyển trạng thái — backend tính `overdue`/`overdueHours` và kiểm bảng chuyển trạng thái.
- Mã: `FR-LEASE-004`; `SCR-LEASE-01`, `BR-LEASE-011`, `BR-LEASE-012`
- File: `frontend/src/components/room/ticket-list.tsx`, `frontend/src/lib/api/lease-lifecycle.api.ts`, `frontend/src/lib/messages/lease-lifecycle.ts`, `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/e2e/lease-ticket.spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt; E2E web **18/18 đạt** — ca mới tự dựng hợp đồng rồi: mở phiếu, chọn mức khẩn, xác nhận cảnh báo 24 giờ hiện, gửi phiếu, thấy phiếu trong danh sách với trạng thái "Chờ chủ phòng nhận"
- Commit: chưa commit
- **Lỗi tự sửa:** test hỏng vì `getByText(/Phiếu sửa chữa/)` khớp 4 phần tử (heading, nút, placeholder) — Playwright strict mode. Đổi sang `getByRole('heading')`.
- Còn lại: (1) **chưa có khối biên bản nhận phòng** và **khối tất toán** trên web — API đã sẵn (`lease-lifecycle.api.ts` đã khai đủ hàm), chỉ cần component; (2) chưa có `SCR-DASH-02` (hàng chờ phiếu của chủ) — API `GET /tickets/mine` đã có; (3) chưa upload ảnh trong phiếu (API nhận `imageUrls`, form chưa có ô chọn ảnh).
