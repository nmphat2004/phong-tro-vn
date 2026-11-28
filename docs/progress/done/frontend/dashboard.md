# Đã làm — frontend — dashboard

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Form tạo hợp đồng thuê trong dashboard (DeepSeek Harness)

- Việc: menu mỗi tin trên `/dashboard` có mục **"Tạo hợp đồng thuê"**. Form chọn người thuê từ danh sách **người đã nhắn tin cho tin đó** (hợp đồng cần người thuê đã liên hệ), ngày bắt đầu, kỳ hạn, số người ở, điều khoản riêng. **Không có ô nhập tiền**: backend chép từ tin đăng (`BR-LEASE-008`); form chỉ hiện cảnh báo khi cọc > 2 tháng cần ghi lý do (`BR-LEASE-002`). Tạo xong chuyển thẳng sang `/lease/[id]`.
- Mã: `FR-LEASE-001`; `SCR-DASH-01`, `BR-LEASE-002`, `BR-LEASE-008`
- File: `frontend/src/components/room/lease-create-panel.tsx`, `frontend/src/lib/messages/lease-create.ts`, `frontend/src/app/(main)/dashboard/page.tsx`, `frontend/e2e/lease-create.spec.ts`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 17 route; E2E web đạt — ca mới tự dựng chủ phòng + tin + người thuê nhắn tin, mở menu, chọn người thuê, bấm tạo, xác nhận chuyển sang trang hợp đồng
- Commit: chưa commit
- Còn lại: chưa có ô chọn **hợp đồng** khi ghi chỉ số điện nước (API đã nhận `leaseId`, giao diện chưa có).

### Chủ phòng ghi chỉ số điện nước theo tháng (DeepSeek Harness)

- Việc: `FR-LEASE-003` bản gọn (chưa cần hợp đồng thuê — chủ dự án chọn hướng này). Menu của mỗi tin trên `/dashboard` có mục **"Ghi chỉ số điện nước"**; bấm vào mở bảng nhập tại chỗ (`MeterReadingPanel`): chọn Điện (kWh) / Nước (m³), tháng, chỉ số đầu kỳ, chỉ số cuối kỳ, đơn giá (tự điền từ tin đăng). Danh sách chỉ số đã ghi hiển thị ngay dưới, kèm tiêu thụ và thành tiền do backend tính. Thêm `getMeterReadings`/`createMeterReading` vào `src/lib/api/room.api.ts`.
- Mã: `FR-LEASE-003`; `SCR-ROOM-06`, `BR-LEASE-010`, `BR-MONEY-004`, `BR-MONEY-006`, `AC-METER-005…007`
- File: `frontend/src/components/room/meter-reading-panel.tsx`, `frontend/src/lib/api/room.api.ts`, `frontend/src/app/(main)/dashboard/page.tsx`, `frontend/e2e/meter-reading.spec.ts`, `docs/frontend/screen-map.md`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt; E2E web **11/11 đạt** trên Supabase thật (test mới: đăng nhập chủ trọ → mở menu → bấm "Ghi chỉ số" → thấy ô nhập); backend E2E **16/16 đạt**
- Commit: chưa commit
- Còn lại: (1) người thuê **chưa xem được** chỉ số của phòng mình — bản gọn chưa có hợp đồng để biết ai là người thuê (`FR-LEASE-003` đầy đủ, đợt 3); (2) chưa có bước người thuê "đã đối chiếu" và chủ "xác nhận đã thu"; (3) chưa xuất hoá đơn (`utility_invoices`).
