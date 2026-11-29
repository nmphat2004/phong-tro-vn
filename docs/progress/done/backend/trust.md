# Đã làm — backend — trust

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Phiếu sửa chữa quá hạn đi vào điểm uy tín (`BR-LEASE-012`, `ENG-029`)

- Việc: `countOverdueTickets()` đã viết từ trước nhưng **chưa nối vào công thức** điểm uy tín, nên chủ phòng bỏ mặc sự cố khẩn 24 giờ vẫn được điểm như nhau — trong khi đó là dấu hiệu rõ nhất của "không quản lý phòng".
  - Thêm thành phần `overdueTickets` (trọng số 10) vào `TRUST_WEIGHTS`; `TrustService.gatherInput` gọi `countOverdueTickets()` + đếm tổng số phiếu.
  - **Phải cân lại trọng số để tổng vẫn đúng 100** (`BR-TRUST-004` đòi công thức công khai và tổng cố định): `avgRating` 30→25, `responseSpeed` 25→20. Đồng thời tăng `MODEL_VERSION` lên `2026-11-v2` để điểm tính theo công thức cũ còn đối chiếu được (`BR-TRUST-006`).
  - Hai quyết định về cách chấm:
    1. Chưa từng nhận phiếu nào → thành phần bị **loại khỏi phép chia**, không cho 0 điểm. Cho 0 là phạt chủ phòng mới vì thiếu dữ liệu — cùng nguyên tắc đã áp cho `responseSpeed`.
    2. Quá **1/2** số phiếu bị quá hạn là hết điểm thành phần (nhân tỷ lệ với 2). Thỉnh thoảng trễ một phiếu là chuyện thường; để quá nửa số phiếu trễ mới là trục trặc.
- Mã: `BR-LEASE-012`, `BR-TRUST-004`, `BR-TRUST-006`; `ENG-029`; `AC-TRUST-020…022`
- File: `backend/src/trust/{trust.config.ts,trust.config.spec.ts,trust.service.ts}`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **57 suite / 678 test** đạt; `npm run test:e2e` **108/108** đạt; `npx nest build` đạt
- Commit: `feat(trust,search): nối phiếu quá hạn vào uy tín, lọc gần trường, báo hai bên khi đóng khiếu nại`
- Còn lại: điểm uy tín đã tính lại được nhưng **màn `SCR-USER-02`** (hiện uy tín cho người xem) vẫn chưa có trên web.

### Điểm uy tín chủ phòng có lý do từng thành phần (DeepSeek Harness)

- Việc: `FR-TRUST-003` / `ENG-022`. `Room.avgRating` chỉ nói về **một phòng**; chủ có 10 tin, phản hồi chậm, hay đổi giá sau khi khách đến xem thì không bị phản ánh ở đâu. Đã thêm bảng `landlord_trust_scores` (điểm 0–100 + `components` JSONB + số đếm thô + `modelVersion` + `computedAt`, lưu **lịch sử** mỗi lần tính chứ không ghi đè) và `TrustService` tính từ dữ liệu thật: đánh giá đã duyệt, tỷ lệ đã xác thực đã thuê (mức 2–3), điểm trung bình, **trung vị giờ trả lời chat**, tin bị ẩn, khiếu nại đã kết luận chủ phòng có lỗi. API công khai `GET /users/:id/trust` + `GET /users/:id/trust/history` (người tìm phòng cần xem trước khi liên hệ), và `GET /trust/recompute/:landlordId` cho job đêm/admin.
- **Luật chặn** (đều có test): `BR-TRUST-004` trọng số công khai trong `trust.config.ts`, có test kiểm tổng đúng 100; `BR-TRUST-005` **chỉ** đếm khiếu nại `RESOLVED` nhắm vào chủ phòng — khiếu nại đang mở **không** hạ điểm ai; `BR-TRUST-006` response luôn có `sampleSize` + `computedAt`, dưới `MIN_SAMPLE = 3` thì **bỏ hẳn trường `score`** chứ không trả một con số không đáng tin.
- **Quyết định thiết kế:** thành phần nào **không có dữ liệu** (ví dụ chủ mới chưa có hội thoại) thì bị **loại khỏi phép chia và chia lại trọng số**, không cho 0 điểm — nếu cho 0 thì hệ thống đang phạt người mới vì họ mới. Có test riêng cho việc này (`AC-TRUST-017`).
- Mã: `FR-TRUST-003`, `ENG-022`; `BR-TRUST-004`, `BR-TRUST-005`, `BR-TRUST-006`, `AC-TRUST-012…021`
- File: `backend/prisma/schema.prisma`, migration `20261129000004_add_landlord_trust_scores`, `backend/src/trust/{trust.module.ts,trust.controller.ts,trust.service.ts,trust.config.ts,trust.config.spec.ts}`, `backend/test/trust.e2e-spec.ts`, `backend/src/app.module.ts`, `docs/business-rules.md`
- Kiểm: migrate 24/24 áp Supabase; `npx jest src/trust` **14/14**; `npm test` 32 suite / **286 test**; `npm run test:e2e` **77/77** (7 ca uy tín); `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có cron job đêm** — `recompute` mới chỉ gọi được qua endpoint, chưa tự chạy theo lịch (cần `@nestjs/schedule`, phải hỏi chủ dự án trước khi thêm gói); (2) **chưa có màn web** `SCR-USER-02` (huy hiệu trên `/rooms/[id]` và `/profile` của chủ); (3) `medianResponseHours` đọc tối đa 200 hội thoại / 2000 tin mỗi lần tính — với chủ lớn thì cần job riêng gom sẵn, hiện chấp nhận được ở quy mô này.
