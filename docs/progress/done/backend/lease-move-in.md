# Đã làm — backend — lease (biên bản nhận phòng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Biên bản nhận phòng có ảnh từng khu vực (DeepSeek Harness)

- Việc: `FR-LEASE-002` / `ENG-028`. **Bài toán thật:** khi trả phòng, chủ nói "hỏng cái này" mà không có ảnh lúc nhận. Không có chứng từ thì `BR-LEASE-003` (tất toán trừ cọc) không thi hành được, và bên yếu thế — thường là người thuê — chịu thiệt. Đã thêm bảng `move_in_reports` (chỉ số điện/nước đầu kỳ, hai mốc xác nhận, `completedAt`) và `move_in_items` (**từng khu vực/thiết bị** có tình trạng + ảnh riêng); API `GET/POST /lease/:id/move-in`, `PUT /lease/move-in/:reportId/confirm`.
- **Vì sao từng dòng thay vì một câu:** ghi "cả phòng tốt" bằng một câu là thứ **không đối chiếu được** khi tranh chấp. Mỗi khu vực là một dòng có tình trạng (`GOOD`/`MINOR_WEAR`/`DAMAGED`) và ảnh riêng.
- **Ba luật chặn** (đều có test): `BR-LEASE-005` chỉ biên bản **cả hai bên xác nhận** mới làm chứng từ — có `assertCanDeductDeposit()` làm cổng duy nhất cho `ENG-030` (tất toán) gọi; `BR-LEASE-009` tình trạng **hư hỏng/hao mòn bắt buộc có ảnh** ("hư hỏng mà không có ảnh là lời nói suông"); biên bản **khoá sau khi cả hai xác nhận** — sửa được sau đó là vô hiệu chứng từ. Chặn thêm hai dòng cùng tên khu vực (dữ liệu rác khó đối chiếu).
- Mã: `FR-LEASE-002`, `ENG-028`; `BR-LEASE-005`, `BR-LEASE-009`, `AC-MOVEIN-001…006`
- File: `backend/prisma/schema.prisma`, migration `20261129000009_add_move_in_reports`, `backend/src/lease/{lease.move-in.ts,lease.move-in.spec.ts,lease.service.ts,lease.controller.ts,dto/lease.dto.ts}`
- Kiểm: migrate 29/29 áp Supabase; `npx jest src/lease` **67/67** (22 ca biên bản); `npm test` 38 suite / **391 test**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` + `npm run build` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** — `SCR-MONEY-03` chưa làm, hiện chỉ có API; (2) chưa có E2E API riêng cho biên bản (chỉ unit test) — nên thêm khi nối web; (3) `assertCanDeductDeposit()` **chưa được gọi ở đâu** vì `FR-LEASE-005` (tất toán) chưa làm — cổng đã sẵn, `ENG-030` chỉ cần gọi; (4) chưa có quy định xoá ảnh biên bản sau bao lâu (`LC-010`).
