# Đã làm — backend — lease (phiếu sửa chữa)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Phiếu sửa chữa có hạn và có lịch sử (DeepSeek Harness)

- Việc: `FR-LEASE-004` / `ENG-029`. **Bài toán thật:** người thuê nhắn chat "hỏng máy lạnh", chủ trả lời qua loa, không ai nhớ, không có hạn — nên **không ai chịu trách nhiệm**. Đã thêm bảng `maintenance_tickets` (tiêu đề, mô tả, ảnh, `severity`, `status`, `dueAt`, `scheduledFor`, `resolvedAt`) + `ticket_events` (nhật ký) và API `GET/POST /lease/:id/tickets`, `PUT /lease/tickets/:ticketId/status`, `GET /tickets/mine` (hàng chờ của chủ).
- **Ba luật chặn** (đều có test): `BR-LEASE-012` chỉ sự cố **`URGENT`** (điện, nước, khoá) mới có `dueAt` = lúc mở + **24 giờ**, kèm cờ `overdue`/`overdueHours`; `BR-LEASE-011` mọi lần đổi trạng thái ghi một dòng `ticket_events` (ai, khi nào, từ đâu sang đâu), **không xoá** phiếu; chuyển trạng thái **không được nhảy cóc** (`OPEN → DONE` bị chặn — bỏ bước nhận việc là cách để không ai biết ai đang làm).
- **Hai quyết định về quyền:** (1) **chỉ người thuê mở phiếu** — cho chủ tự mở thì hạn phản hồi thành trò tự chấm điểm; (2) **chỉ chủ phòng đánh dấu `ACKED`/`IN_PROGRESS`/`DONE`** — người thuê không tự nói "đã sửa xong", nhưng **mở tranh chấp `DISPUTED` được**, đó là quyền của họ.
- `countOverdueTickets()` đã viết sẵn cho `BR-LEASE-012` ("quá hạn ghi vào điểm uy tín") nhưng **chưa nối** vào công thức `FR-TRUST-003`.
- Mã: `FR-LEASE-004`, `ENG-029`; `BR-LEASE-011`, `BR-LEASE-012`, `AC-TICKET-001…009`
- File: `backend/prisma/schema.prisma`, migration `20261129000011_add_maintenance_tickets`, `backend/src/lease/{lease.ticket.ts,lease.ticket.spec.ts,lease.service.ts,lease.controller.ts,lease.module.ts,dto/lease.dto.ts}`
- Kiểm: migrate 31/31 áp Supabase; `npx jest src/lease/lease.ticket` **22/22**; `npm test` 40 suite / **430 test**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` + `npm run build` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** `SCR-LEASE-01` (`/lease/[contractId]/tickets`) và `SCR-DASH-02` (hàng chờ của chủ); (2) chưa nối `countOverdueTickets` vào điểm uy tín; (3) chưa có nhắc nhở tự động khi gần/quá hạn — hiện chỉ đánh cờ trong danh sách, cần cron (phải hỏi trước khi thêm `@nestjs/schedule`).
