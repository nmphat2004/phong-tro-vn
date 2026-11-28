# Đã làm — backend — auth

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Phân quyền theo năng lực, bỏ rẽ nhánh vai trò (DeepSeek Harness)

- Việc: tạo `src/auth/capabilities.ts` (`CAPABILITIES` 14 năng lực, `capabilitiesOf`, `can`, `canAny`). `Role` nay chỉ là **nguồn cấp năng lực mặc định** và nhãn hiển thị; cột `User.capabilities` được ưu tiên khi có. `LandlordGuard`/`AdminGuard` hỏi năng lực thay vì so `role`; thay 5 nhánh `role ===`/`!==` còn lại ở `rooms.write.ts` (`removeRoom`), `rooms.report.ts` (chuyển từ controller xuống service — đúng ranh giới "controller chỉ ánh xạ"), `reviews.service.ts` (`remove`), `admin.service.ts` (`toggleUserBan`), `users.controller.ts` (tự xoá tài khoản).
- Mã: `ENG-009`; `LC-001`, `ADR-011`, `AC-AUTH-005…008`, `BR-ADMIN-002`, `BR-ROOM-009`
- File: `backend/src/auth/capabilities.ts`, `backend/src/auth/capabilities.spec.ts`, `backend/src/auth/guards/{admin,landlord}.guard.ts`, `backend/src/auth/guards/guards.spec.ts`, `backend/src/rooms/{rooms.write.ts,rooms.report.ts,rooms.service.ts,rooms.controller.ts}`, `backend/src/reviews/reviews.service.ts`, `backend/src/admin/admin.service.ts`, `backend/src/users/users.controller.ts`
- Kiểm: `npm test` 20 suite / 141 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: cột `User.capabilities` trong `schema.prisma` + migration **chưa làm** (chờ Postgres); mã nguồn đã sẵn sàng đọc cột đó nên chỉ cần thêm cột là dùng được
