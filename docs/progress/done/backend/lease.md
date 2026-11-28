# Đã làm — backend — lease

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Ghi chỉ số điện nước theo tháng, bản gọn chưa cần hợp đồng (DeepSeek Harness)

- Việc: dự án **chưa có bảng `leases`** nên `FR-LEASE-003` đầy đủ (chỉ số gắn hợp đồng + hoá đơn + đối chiếu hai phía) chưa làm được. Chủ dự án chốt hướng **bản gọn**: chỉ số gắn **phòng**, chủ phòng nhập theo tháng, tính tiêu thụ và thành tiền ngay. Đã làm: bảng `meter_readings`, `POST/GET /rooms/:id/meter-readings`, panel nhập trên `/dashboard`, mục done chi tiết ở [done/backend/rooms.md](../backend/rooms.md) và [done/frontend/dashboard.md](../frontend/dashboard.md).
- Mã: `FR-LEASE-003`; `BR-LEASE-010`, `BR-MONEY-004`, `BR-MONEY-006`
- File: `backend/prisma/schema.prisma`, migration `20261128000008_add_meter_readings`, `backend/src/rooms/rooms.meter.ts`, `frontend/src/components/room/meter-reading-panel.tsx`
- Kiểm: backend 24 suite / 171 test đạt, E2E API 16/16 đạt; frontend build đạt, E2E web 11/11 đạt; check-docs 78 file 0 lỗi
- Commit: chưa commit
- Còn lại: **đợt 3 phải làm `FR-LEASE-001` (hợp đồng thuê) trước** rồi mới bổ sung được: (1) người thuê xem chỉ số của phòng mình; (2) `utility_invoices` + bước người thuê "đã đối chiếu", chủ "xác nhận đã thu"; (3) chặn chỉ số đầu kỳ lệch với chỉ số cuối kỳ tháng trước (hiện chỉ chặn `current >= previous`).
