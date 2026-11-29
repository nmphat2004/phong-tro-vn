# Đã làm — backend — disputes

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Phân trang hàng chờ khiếu nại của admin

- Việc: `listAdminDisputes` lấy **toàn bộ** khiếu nại rồi mới lọc/sắp xếp trong bộ nhớ. Bảng khiếu nại không tự xoá (`BR-TRUST-009`) nên nó chỉ phình ra, và mỗi lần admin mở trang là một lần tải cả bảng.
  - `page`/`limit` vào `AdminDisputeQueryDto` (`@IsInt`, `@Min(1)`, `@Max(100)` — nhận `limit=101` trả `400`).
  - Điều kiện "quá hạn" (`status` còn mở **và** `dueAt < now`) **biểu diễn được bằng CSDL**, nên lọc và `count` đều làm ở đó rồi mới phân trang. Quan trọng: nếu lọc `overdue` trong bộ nhớ như trước thì số dòng mỗi trang sẽ **sai** — trang 1 có thể trả 3 dòng dù `limit` là 20.
  - Trả `{ data, meta: { total, page, limit, totalPages } }` thay vì mảng trần. Đây là **đổi hợp đồng API**; E2E cũ đọc `Array.isArray(queue.body)` nên đỏ — đã sửa và thêm hai ca cho phân trang (`AC-DISPUTE-011/012`).
  - Web: `getAdminDisputes` trả `PaginatedDisputes`, trang có nút Trước/Tiếp và tổng số. Đổi bộ lọc thì **reset về trang 1** — giữ trang cũ sau khi đổi bộ lọc sẽ ra trang trống hoặc nhảy cóc.
- Mã: `FR-TRUST-001`, `BR-TRUST-007`, `BR-TRUST-009`; `AC-DISPUTE-011/012`; `SCR-ADMIN-06`
- File: `backend/src/disputes/{disputes.rules.ts,disputes.service.ts,dto/dispute.dto.ts}`, `backend/test/disputes.e2e-spec.ts`, `frontend/src/lib/api/dispute.api.ts`, `frontend/src/app/(admin)/admin/complaints/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt (hai app); `npx eslint src --max-warnings=0` đạt; `npm run lint` 0 lỗi; `npm test` **692 test** đạt; `npm run test:e2e` backend **113/113** đạt; `npm run test:e2e` web **17/17** đạt; build hai app đạt. Đã mở `/admin/complaints` trên `npm run dev` bằng tài khoản admin thật: trang đọc được dữ liệu phân trang, không hiện lỗi tải.
- Commit: `feat(admin): phân trang hàng chờ khiếu nại`
- Còn lại: chưa có sắp xếp tuỳ chọn (chỉ theo hạn xử lý tăng dần) và chưa lọc theo khoảng ngày.

### Báo động nội bộ khi khiếu nại quá hạn 48 giờ (`BR-TRUST-007`)

- Việc: quá hạn trước đây chỉ là cờ `overdue` trong hàng chờ `/admin/complaints` — admin phải **tự mở trang** mới thấy. Cam kết 48 giờ với người dùng mà việc trễ chỉ hiện khi có người tình cờ vào xem thì cam kết đó vô nghĩa.
  - `disputes.overdue.ts` `alertOverdueDisputes()`: tìm khiếu nại `OPEN`/`IN_REVIEW` có `dueAt < now`, gửi thông báo cho **mọi người có năng lực `REVIEW_MODERATE`** (không hardcode vai trò — `ADR-011`).
  - **Chỉ báo một lần cho mỗi khiếu nại.** Một khiếu nại quá hạn 5 ngày sẽ tạo 5 thông báo mỗi đêm, và admin sẽ học cách bỏ qua chúng — đúng thứ cần tránh. Đánh dấu bằng tiền tố `[quá hạn khiếu nại] <id>` trong nội dung.
  - Chạy trong **job đêm đã có** (`MaintenanceJob.runOverdueDisputeAlerts`), không thêm lịch cron mới: thông báo cho admin không cần đúng phút, và thêm lịch là thêm chỗ để quên.
  - Lỗi gửi bị nuốt: job đêm không được sập vì việc phụ.
- Mã: `BR-TRUST-007`, `BR-TRUST-009`; `AC-TRUST-040…045`
- File: `backend/src/disputes/{disputes.overdue.ts,disputes.overdue.spec.ts}`, `backend/src/trust/{maintenance.job.ts,maintenance.job.spec.ts,trust.module.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **59 suite / 692 test** đạt; `npm run test:e2e` **111/111** đạt
- Commit: `fix(auth): token của tài khoản bị khoá bị từ chối ngay`
- Còn lại: chưa có kênh ngoài app (email/SMS) cho cảnh báo này — hiện chỉ vào hộp thông báo trong web.

### Báo cả hai bên khi khiếu nại có kết luận (lead)

- Việc: `resolveDispute` chỉ đổi trạng thái và ghi nhật ký — người mở khiếu nại lẫn bên bị khiếu nại **không nhận được gì**, phải tự mở lại trang để kiểm, có khi không bao giờ biết kết quả. Cam kết 48 giờ chỉ có nghĩa nếu hai bên được báo lúc nó kết thúc.
  - Thêm giá trị `DISPUTE_RESOLVED` vào enum `NotificationType` (migration `20261129000019`, `ADD VALUE IF NOT EXISTS` nên chạy lại không hỏng).
  - `disputes.notify.ts` `notifyDisputeResolved()` gửi cho **người mở** ("Khiếu nại của bạn đã được xử lý/đã được xem xét") và **bên bị khiếu nại** ("Có kết luận về một khiếu nại liên quan tới bạn"). Câu chữ khác nhau theo góc nhìn người nhận: gửi một câu chung là nói với người dùng bằng giọng admin, không phải giọng hệ thống.
  - Báo **cả bên thắng và bên thua**: chỉ báo người thắng thì bên bị kết luận có lỗi không biết mình bị ghi nhận gì — đó là cách chắc chắn nhất để họ khiếu nại lại lần nữa.
  - Gửi **sau** khi kết luận đã ghi, và nuốt lỗi gửi: kết luận trong CSDL là sự thật, thông báo chỉ là cách báo tin.
- Mã: `FR-TRUST-001`; `BR-TRUST-009`, `BR-TRUST-007`, `BR-TRUST-008`; `AC-TRUST-030…035`
- File: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261129000019_add_dispute_resolved_notification/migration.sql`, `backend/src/disputes/{disputes.notify.ts,disputes.notify.spec.ts,disputes.service.ts,disputes.module.ts}`
- Kiểm: `npx prisma migrate deploy` áp migration thứ 39 đạt; `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **57 suite / 678 test** đạt; `npm run test:e2e` **103/103 + 5 ca mới của lọc trường** đạt; `npx nest build` đạt
- Commit: `feat(trust,search): nối phiếu quá hạn vào uy tín, lọc gần trường, báo hai bên khi đóng khiếu nại`
- Còn lại: chưa có báo động tự động khi khiếu nại quá hạn (hiện chỉ có cờ `overdue` cho admin xem trên `/admin/complaints`).

### Khiếu nại có cam kết thời gian xử lý (DeepSeek Harness)

- Việc: `FR-TRUST-001` / `ENG-021`. Trước đây chỉ có `Report` (báo cáo tin: ai cũng báo được, không có hạn, người gửi không thấy gì xảy ra). Khiếu nại là việc nghiêm trọng hơn: có bằng chứng, có bên bị khiếu nại, có yêu cầu bồi thường/hoàn cọc, và **có cam kết thời gian với người dùng**. Bảng `disputes` + `dispute_events`; API `POST /disputes`, `GET /disputes/mine`, `GET /admin/disputes`, `PUT /admin/disputes/:id/review`, `PUT /admin/disputes/:id/resolve`.
- **Luật chặn** (đều có test): `BR-TRUST-007` hạn **48 giờ** gán ngay lúc mở, quá hạn thì đánh cờ `overdue` xếp lên đầu hàng chờ nhưng **không tự đóng** (`ADR-012`: máy không quyết việc kiện tụng); `BR-TRUST-008` kết luận **và căn cứ** đều bắt buộc ≥ 20 ký tự — kết luận "không đồng ý" suông bị từ chối; `BR-TRUST-009` **không có endpoint xoá**, mọi chuyển trạng thái ghi một dòng `dispute_events` (khớp `BR-ADMIN-005`). Khiếu nại phải kèm ≥ 1 bằng chứng; không tự khiếu nại chính mình (ràng buộc cả ở CSDL). Admin nhận việc muộn **không được gia hạn** `dueAt` — cam kết là với người dùng.
- Mã: `FR-TRUST-001`, `ENG-021`; `BR-TRUST-007`, `BR-TRUST-008`, `BR-TRUST-009`, `BR-ADMIN-005`, `AC-DISPUTE-001…010`
- File: `backend/prisma/schema.prisma`, migration `20261129000003_add_disputes`, `backend/src/disputes/{disputes.module.ts,disputes.controller.ts,disputes.service.ts,disputes.rules.ts,disputes.rules.spec.ts,dto/dispute.dto.ts}`, `backend/test/disputes.e2e-spec.ts`, `backend/src/app.module.ts`, `docs/business-rules.md`
- Kiểm: migrate 23/23 áp Supabase; `npx jest src/disputes` **21/21**; `npm test` 31 suite / **272 test**; `npm run test:e2e` **70/70** (13 ca khiếu nại, gồm cả phần admin thật: hàng chờ, nhận xử lý, kết luận quá ngắn bị từ chối, đóng thành công, không đóng lại được); `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** — `SCR-ADMIN-06` (hàng chờ + SLA) và `SCR-USER-03` (mở/theo dõi khiếu nại trong `/profile`) chưa làm, hiện chỉ có API; (2) chưa gửi **thông báo** cho hai bên khi admin đóng khiếu nại — spec yêu cầu "thông báo cả hai bên"; (3) chưa có báo động nội bộ tự động khi quá hạn (hiện chỉ đánh cờ trong danh sách, admin phải mở mới thấy); (4) kết luận chưa tự thu hồi xác minh đã thuê dù `BR-TRUST-003` cho phép — hai việc chưa nối vào nhau.
