# Đã làm — frontend — admin

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tách nhãn tiếng Việt của `(admin)` ra `lib/messages/admin.ts` (lead)

- Việc: bước 1 của `WEB-001` cho bốn màn quản trị — `users` (36 ký tự tiếng Việt viết cứng), `rooms`, `reviews`, `dashboard`. Thêm `ADMIN_MESSAGES` gồm nhãn nút, nhãn mức rủi ro gian lận, thông điệp toast và câu `confirm`.
- **Không** đưa nhãn trạng thái phòng (`AVAILABLE`/`PENDING`/`HIDDEN`/`RENTED`) vào đây: chúng đã có trong `@phongtro/shared-types` (`API-002`) để backend và web nói cùng một câu — chép lại là tạo nguồn thứ hai rồi lệch.
- Mã: `WEB-001`; `SCR-ADMIN-01`…`SCR-ADMIN-04`
- File: `frontend/src/lib/messages/admin.ts`, `frontend/src/app/(admin)/admin/{users,rooms,reviews,dashboard}/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt; `npm run test:e2e` 17/17 đạt. Đã mở trên `npm run dev` bằng tài khoản `ADMIN` thật: `/admin/users` (Chủ trọ/Người thuê), `/admin/rooms` (Quản lý tin đăng), `/admin/dashboard` (Tổng quan, Tổng số tin đăng) — nhãn hiển thị giống hệt trước khi tách.
- Còn lại: `/admin/reports` đã có `admin-reports.ts` từ trước; chuỗi trong `components/profiles/*` và `components/layouts/header.tsx` chưa tách hết.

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
