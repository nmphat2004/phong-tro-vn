# Đã làm — backend — trust

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Điểm uy tín chủ phòng có lý do từng thành phần (DeepSeek Harness)

- Việc: `FR-TRUST-003` / `ENG-022`. `Room.avgRating` chỉ nói về **một phòng**; chủ có 10 tin, phản hồi chậm, hay đổi giá sau khi khách đến xem thì không bị phản ánh ở đâu. Đã thêm bảng `landlord_trust_scores` (điểm 0–100 + `components` JSONB + số đếm thô + `modelVersion` + `computedAt`, lưu **lịch sử** mỗi lần tính chứ không ghi đè) và `TrustService` tính từ dữ liệu thật: đánh giá đã duyệt, tỷ lệ đã xác thực đã thuê (mức 2–3), điểm trung bình, **trung vị giờ trả lời chat**, tin bị ẩn, khiếu nại đã kết luận chủ phòng có lỗi. API công khai `GET /users/:id/trust` + `GET /users/:id/trust/history` (người tìm phòng cần xem trước khi liên hệ), và `GET /trust/recompute/:landlordId` cho job đêm/admin.
- **Luật chặn** (đều có test): `BR-TRUST-004` trọng số công khai trong `trust.config.ts`, có test kiểm tổng đúng 100; `BR-TRUST-005` **chỉ** đếm khiếu nại `RESOLVED` nhắm vào chủ phòng — khiếu nại đang mở **không** hạ điểm ai; `BR-TRUST-006` response luôn có `sampleSize` + `computedAt`, dưới `MIN_SAMPLE = 3` thì **bỏ hẳn trường `score`** chứ không trả một con số không đáng tin.
- **Quyết định thiết kế:** thành phần nào **không có dữ liệu** (ví dụ chủ mới chưa có hội thoại) thì bị **loại khỏi phép chia và chia lại trọng số**, không cho 0 điểm — nếu cho 0 thì hệ thống đang phạt người mới vì họ mới. Có test riêng cho việc này (`AC-TRUST-017`).
- Mã: `FR-TRUST-003`, `ENG-022`; `BR-TRUST-004`, `BR-TRUST-005`, `BR-TRUST-006`, `AC-TRUST-012…021`
- File: `backend/prisma/schema.prisma`, migration `20261129000004_add_landlord_trust_scores`, `backend/src/trust/{trust.module.ts,trust.controller.ts,trust.service.ts,trust.config.ts,trust.config.spec.ts}`, `backend/test/trust.e2e-spec.ts`, `backend/src/app.module.ts`, `docs/business-rules.md`
- Kiểm: migrate 24/24 áp Supabase; `npx jest src/trust` **14/14**; `npm test` 32 suite / **286 test**; `npm run test:e2e` **77/77** (7 ca uy tín); `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có cron job đêm** — `recompute` mới chỉ gọi được qua endpoint, chưa tự chạy theo lịch (cần `@nestjs/schedule`, phải hỏi chủ dự án trước khi thêm gói); (2) **chưa có màn web** `SCR-USER-02` (huy hiệu trên `/rooms/[id]` và `/profile` của chủ); (3) `medianResponseHours` đọc tối đa 200 hội thoại / 2000 tin mỗi lần tính — với chủ lớn thì cần job riêng gom sẵn, hiện chấp nhận được ở quy mô này.
