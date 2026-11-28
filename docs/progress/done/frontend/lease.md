# Đã làm — frontend — lease

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Trang hợp đồng thuê (DeepSeek Harness)

- Việc: màn `SCR-MONEY-01` ở `/lease/[contractId]`. Hiện các bên (Bên A/B), thông tin phòng, thời hạn, giá thuê và tiền cọc kèm đơn vị, điều khoản riêng, danh sách phụ lục; nút **"Xác nhận đã ký"** (chỉ hiện khi hợp đồng còn `DRAFT` và mình chưa xác nhận) và nút **"Tải PDF"** (gọi blob, tạo link tải). Câu miễn trừ pháp lý và câu "không giữ tiền cọc" hiện cuối trang.
- Mã: `FR-LEASE-001`; `SCR-MONEY-01`, `ADR-019`, `BR-LEASE-004`, `BR-LEASE-007`
- File: `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/src/lib/api/lease.api.ts`, `frontend/src/lib/messages/lease.ts`, `frontend/e2e/lease.spec.ts`, `docs/frontend/screen-map.md`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 17 route; E2E web **13/13 đạt** (2 ca mới: chủ phòng mở hợp đồng thấy đủ mục + tiền `3.500.000` + câu miễn trừ; người lạ mở hợp đồng không tồn tại thì thấy thông báo chứ không trắng trang)
- Commit: chưa commit
- **Lỗi đã sửa trong lúc làm**: lần đầu đọc `params.id` trong khi route là `[contractId]` → `undefined`, trang luôn hiện "không tìm thấy" dù API trả 200. Đã đổi sang `params.contractId`. Nếu sau này đổi tên thư mục route thì phải đổi cả khoá đọc `params`.
- Còn lại: chưa có form **tạo** hợp đồng trên web (hiện tạo qua API) — cần thêm vào `SCR-DASH-01`.
