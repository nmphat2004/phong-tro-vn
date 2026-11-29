# Đã làm — frontend — admin

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Màn hàng chờ khiếu nại `/admin/complaints` (lead)

- Việc: dựng `SCR-ADMIN-06` (`FR-TRUST-001`) — trước đó API khiếu nại đã có nhưng admin **không có chỗ nào nhìn thấy** việc cần xử lý, nên cam kết 48 giờ không ai theo dõi được.
  - Thêm `dispute.api.ts` (`getAdminDisputes`, `startDisputeReview`, `resolveDispute`) + `messages/complaints.ts` (`WEB-001`: không viết cứng chữ trong component).
  - Lọc theo trạng thái và "chỉ việc quá hạn"; hiện hạn xử lý, bằng chứng (link), nhật ký `dispute_events`; **không có nút xoá** (`BR-TRUST-009` — chỉ đóng).
  - Cờ quá hạn và số giờ quá hạn **do backend trả**, web không tự so giờ: hạn tính theo giờ server (`BR-TRUST-007`).
  - Form kết luận: chọn `RESOLVED`/`DISMISSED`, bắt buộc lý do ≥ 20 ký tự và ≥ 1 căn cứ trước khi gửi — web chặn sớm cho dễ hiểu, backend vẫn là nơi quyết (`BR-TRUST-008`).
  - Thêm mục menu "Khiếu nại" vào `(admin)/layout.tsx`.
- Mã: `FR-TRUST-001`; `BR-TRUST-007`, `BR-TRUST-008`, `BR-TRUST-009`; `SCR-ADMIN-06`
- File: `frontend/src/app/(admin)/admin/complaints/page.tsx`, `frontend/src/app/(admin)/layout.tsx`, `frontend/src/lib/api/dispute.api.ts`, `frontend/src/lib/messages/complaints.ts`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt và liệt kê route `/admin/complaints`. Đã mở trên `npm run dev` bằng tài khoản `ADMIN` thật: trang hiện tiêu đề "Hàng chờ khiếu nại", bộ lọc trạng thái và ô "Chỉ việc quá hạn".
- Còn lại: (1) chưa có thông báo cho hai bên khi đóng khiếu nại (việc backend `ENG-021`); (2) chưa có màn `SCR-USER-03` để người dùng tự mở và theo dõi khiếu nại (`POST /disputes`, `GET /disputes/mine` đã có); (3) `visible` của hàng chờ chưa phân trang — hiện tải hết, đủ cho lưu lượng hiện tại nhưng cần phân trang khi đông.
