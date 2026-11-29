# Đã làm — backend — lease (tất toán trả phòng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tất toán trả phòng, chặn trừ vô căn cứ (DeepSeek Harness)

- Việc: `FR-LEASE-005` / `ENG-030`. **Bài toán thật:** lúc trả phòng hai bên cãi nhau về cọc, không có bản tính nào cả hai đồng ý. Đã thêm bảng `lease_settlements` (`depositHeld`, `unpaidUtilities`, `damages` JSONB, `damageTotal`, `refundAmount`, `status`, hai mốc xác nhận) + `GET/POST /lease/:id/settlement`, `PUT /lease/settlements/:id/confirm`.
- **Ba cổng chặn, theo thứ tự từ chứng từ tới tiền:**
  1. `BR-LEASE-005` — có mục hư hỏng thì **bắt buộc** biên bản nhận phòng đủ hai bên (gọi `assertCanDeductDeposit` của `ENG-028`).
  2. **Mỗi mục hư hỏng phải khớp một dòng trong biên bản** — không cho trừ khoản không ai ghi nhận lúc nhận phòng. Đây là chỗ dễ mất tiền oan nhất.
  3. `BR-LEASE-003` — tiền **tính ở server** bằng `computeSettlement`, không nhận số đã tính từ ngoài.
- **Quyết định thiết kế:** `refundAmount` **không bao giờ âm**. "Trả lại -500.000đ" là con số vô nghĩa với người dùng; khi phần trừ vượt cọc, trả `0` kèm `outstandingAmount` để hai bên thấy rõ người thuê còn nợ bao nhiêu.
- `BR-LEASE-013`: còn khiếu nại `OPEN`/`IN_REVIEW` của hai bên thì **chưa chốt** được — chốt rồi mới phát hiện tranh chấp thì bản tất toán đã thành chứng từ. Đủ hai bên xác nhận thì tự đóng hợp đồng (`status = ENDED`).
- Mã: `FR-LEASE-005`, `ENG-030`; `BR-LEASE-003`, `BR-LEASE-005`, `BR-LEASE-013`, `AC-SETTLE-001…007`
- File: `backend/prisma/schema.prisma`, migration `20261129000010_add_lease_settlements`, `backend/src/lease/{lease.settlement.ts,lease.settlement.spec.ts,lease.service.ts,lease.controller.ts,dto/lease.dto.ts}`
- Kiểm: migrate 30/30 áp Supabase; `npx jest src/lease` **84/84** (17 ca tất toán); `npm test` 39 suite / **408 test**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` + `npm run build` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa có màn web** `SCR-MONEY-05`; (2) chưa E2E API riêng; (3) khi chốt tất toán **chưa ẩn tin** đăng (spec ghi "chốt thì đóng hợp đồng, ẩn tin") — mới đóng hợp đồng; (4) `damages` lưu JSONB nên không có khoá ngoại tới `move_in_items` — ràng buộc "phải khớp biên bản" kiểm ở service, CSDL không tự bảo đảm.
