# Đã làm — backend — disputes

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Khiếu nại có cam kết thời gian xử lý (DeepSeek Harness)

- Việc: `FR-TRUST-001` / `ENG-021`. Trước đây chỉ có `Report` (báo cáo tin: ai cũng báo được, không có hạn, người gửi không thấy gì xảy ra). Khiếu nại là việc nghiêm trọng hơn: có bằng chứng, có bên bị khiếu nại, có yêu cầu bồi thường/hoàn cọc, và **có cam kết thời gian với người dùng**. Bảng `disputes` + `dispute_events`; API `POST /disputes`, `GET /disputes/mine`, `GET /admin/disputes`, `PUT /admin/disputes/:id/review`, `PUT /admin/disputes/:id/resolve`.
- **Luật chặn** (đều có test): `BR-TRUST-007` hạn **48 giờ** gán ngay lúc mở, quá hạn thì đánh cờ `overdue` xếp lên đầu hàng chờ nhưng **không tự đóng** (`ADR-012`: máy không quyết việc kiện tụng); `BR-TRUST-008` kết luận **và căn cứ** đều bắt buộc ≥ 20 ký tự — kết luận "không đồng ý" suông bị từ chối; `BR-TRUST-009` **không có endpoint xoá**, mọi chuyển trạng thái ghi một dòng `dispute_events` (khớp `BR-ADMIN-005`). Khiếu nại phải kèm ≥ 1 bằng chứng; không tự khiếu nại chính mình (ràng buộc cả ở CSDL). Admin nhận việc muộn **không được gia hạn** `dueAt` — cam kết là với người dùng.
- Mã: `FR-TRUST-001`, `ENG-021`; `BR-TRUST-007`, `BR-TRUST-008`, `BR-TRUST-009`, `BR-ADMIN-005`, `AC-DISPUTE-001…010`
- File: `backend/prisma/schema.prisma`, migration `20261129000003_add_disputes`, `backend/src/disputes/{disputes.module.ts,disputes.controller.ts,disputes.service.ts,disputes.rules.ts,disputes.rules.spec.ts,dto/dispute.dto.ts}`, `backend/test/disputes.e2e-spec.ts`, `backend/src/app.module.ts`, `docs/business-rules.md`
- Kiểm: migrate 23/23 áp Supabase; `npx jest src/disputes` **21/21**; `npm test` 31 suite / **272 test**; `npm run test:e2e` **70/70** (13 ca khiếu nại, gồm cả phần admin thật: hàng chờ, nhận xử lý, kết luận quá ngắn bị từ chối, đóng thành công, không đóng lại được); `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** — `SCR-ADMIN-06` (hàng chờ + SLA) và `SCR-USER-03` (mở/theo dõi khiếu nại trong `/profile`) chưa làm, hiện chỉ có API; (2) chưa gửi **thông báo** cho hai bên khi admin đóng khiếu nại — spec yêu cầu "thông báo cả hai bên"; (3) chưa có báo động nội bộ tự động khi quá hạn (hiện chỉ đánh cờ trong danh sách, admin phải mở mới thấy); (4) kết luận chưa tự thu hồi xác minh đã thuê dù `BR-TRUST-003` cho phép — hai việc chưa nối vào nhau.
