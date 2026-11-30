# Đã làm — backend — lease (tất toán trả phòng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Chốt tất toán thì ẩn tin (`ENG-030`)

- Việc: comment trong `confirmSettlement` ghi "chốt thì đóng hợp đồng **và ẩn tin**", nhưng code **chỉ đóng hợp đồng**. Hệ quả: phòng đã trả vẫn nằm trong danh sách tìm kiếm với trạng thái sẵn có, nên người thuê mới gọi hỏi một phòng không còn — và chủ phòng phải tự vào sửa trạng thái, việc mà hệ thống biết chắc phải làm.
  - Đủ hai bên xác nhận thì `room.updateMany({ where: { id, status: 'RENTED' }, data: { status: 'AVAILABLE' } })`.
  - **Chỉ ẩn tin đang `RENTED`**: nếu chủ phòng đã tự đặt `HIDDEN` (đang sửa tin) thì không ghi đè — họ có ý định riêng. Điều kiện `status: 'RENTED'` trong `where` chính là điều bảo vệ này, nên có test riêng cho nó.
  - Phải thêm `roomId` vào `select` của `leaseSettlement.findUnique` — trước đó không lấy nên `lease.roomId` là `undefined`.
- Mã: `ENG-030`, `FR-LEASE-005`; `AC-SETTLE-020/021/022`
- File: `backend/src/lease/{lease.settlement.ts,lease.settlement.spec.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **748 test** đạt; `npx nest build` đạt. Test cũ `AC-SETTLE-006` đỏ vì mock thiếu `room.updateMany` — đúng là hành vi mới, đã thêm mock.
- Commit: `fix(lease): chốt tất toán thì ẩn tin đang cho thuê`
- Còn lại: chưa thông báo cho người đã lưu tin biết phòng đã cho thuê xong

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
