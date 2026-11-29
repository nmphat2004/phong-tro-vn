# Đã làm — backend — auth

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Token của tài khoản bị khoá bị từ chối ngay (`ENG-040`)

- Việc: `jwt.strategy.ts` chỉ đọc payload, **không chạm CSDL**. Hệ quả: admin khoá một tài khoản thì người đó vẫn đăng tin, nhắn tin, đánh giá được tới khi token hết hạn (7 ngày) — "khoá" không có tác dụng thật. Đây là lỗ bảo mật, không phải nợ kỹ thuật nhỏ.
  - `JwtStrategy.validate()` giờ tra `{ isDeleted, bannedAt }` của người dùng. Tài khoản bị khoá hoặc đã xoá → trả `null` → guard trả `401`. Token của người đã xoá hẳn khỏi CSDL cũng bị từ chối.
  - **Cache 60 giây, nhưng chỉ cache tài khoản CÒN HIỆU LỰC.** Không có cache thì mỗi request là một truy vấn CSDL, kể cả tìm kiếm công khai. Không cache trạng thái **khoá** thì mở khoá xong người dùng bị chặn thêm 60 giây mà không hiểu vì sao.
  - **`invalidate(userId)`** gọi từ `AdminService.toggleUserBan` — nhờ vậy khoá có hiệu lực **tức thì**. Đây là chỗ test E2E bắt được lỗ thật của bản đầu: cache 60 giây làm khoá trễ tới 1 phút, tức người bị khoá vì gian lận vẫn đăng tin được thêm 1 phút sau khi admin bấm.
  - Test E2E đi qua **đúng đường thật** `PUT /admin/users/:id/ban`. Bản đầu của test sửa thẳng CSDL nên **không** đi qua `invalidate` và đỏ — đúng như mong đợi; sửa test sang đường thật thì xanh.
- Mã: `ENG-040`; `BR-REC-002`, `BR-DATA-007`; `AC-AUTH-040…049`
- File: `backend/src/auth/strategies/{jwt.strategy.ts,jwt.strategy.spec.ts}`, `backend/src/admin/{admin.service.ts,admin.service.spec.ts,admin.module.ts}`, `backend/src/trust/{maintenance.job.ts,maintenance.job.spec.ts}`, `backend/test/account-ban.e2e-spec.ts`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **59 suite / 692 test** đạt; `npm run test:e2e` **111/111** đạt; `npx nest build` đạt
- Commit: `fix(auth): token của tài khoản bị khoá bị từ chối ngay`
- Còn lại: cache là **cục bộ trong tiến trình**, nên khi chạy nhiều instance backend thì `invalidate()` chỉ xoá cache của instance đã xử lý request khoá; các instance khác vẫn giữ tới 60 giây. Đúng khi scale cần Redis (cùng việc với `API-008`).

### Phân quyền theo năng lực, bỏ rẽ nhánh vai trò (DeepSeek Harness)

- Việc: tạo `src/auth/capabilities.ts` (`CAPABILITIES` 14 năng lực, `capabilitiesOf`, `can`, `canAny`). `Role` nay chỉ là **nguồn cấp năng lực mặc định** và nhãn hiển thị; cột `User.capabilities` được ưu tiên khi có. `LandlordGuard`/`AdminGuard` hỏi năng lực thay vì so `role`; thay 5 nhánh `role ===`/`!==` còn lại ở `rooms.write.ts` (`removeRoom`), `rooms.report.ts` (chuyển từ controller xuống service — đúng ranh giới "controller chỉ ánh xạ"), `reviews.service.ts` (`remove`), `admin.service.ts` (`toggleUserBan`), `users.controller.ts` (tự xoá tài khoản).
- Mã: `ENG-009`; `LC-001`, `ADR-011`, `AC-AUTH-005…008`, `BR-ADMIN-002`, `BR-ROOM-009`
- File: `backend/src/auth/capabilities.ts`, `backend/src/auth/capabilities.spec.ts`, `backend/src/auth/guards/{admin,landlord}.guard.ts`, `backend/src/auth/guards/guards.spec.ts`, `backend/src/rooms/{rooms.write.ts,rooms.report.ts,rooms.service.ts,rooms.controller.ts}`, `backend/src/reviews/reviews.service.ts`, `backend/src/admin/admin.service.ts`, `backend/src/users/users.controller.ts`
- Kiểm: `npm test` 20 suite / 141 test đạt; `npx eslint src --max-warnings=0` exit 0; `npx tsc --noEmit` exit 0
- Commit: chưa commit
- Còn lại: cột `User.capabilities` trong `schema.prisma` + migration **chưa làm** (chờ Postgres); mã nguồn đã sẵn sàng đọc cột đó nên chỉ cần thêm cột là dùng được
