# Đã làm — backend — users

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Unit test `UserService` (DeepSeek Harness)

- Việc: viết `users.service.spec.ts` phủ đổi hồ sơ (chặn tự nâng `ADMIN`), đổi mật khẩu (sai mật khẩu cũ, trùng mật khẩu cũ, tài khoản Google chưa có mật khẩu), lưu phòng (phòng không tồn tại, không tự thông báo cho chính mình), kiểm trạng thái đã lưu.
- Mã: `ENG-003`; `AC-USER-001`, `AC-USER-002`, `BR-AUTH-005`, `BR-AUTH-006`, `BR-ROOM-009`
- File: `backend/src/users/users.service.spec.ts`
- Kiểm: `npx jest src/users` 10/10 đạt; `npx eslint src --max-warnings=0` exit 0; `npm test` 10 suite / 57 test đạt
- Commit: chưa commit
- Còn lại: `auth`, `upload`, `admin`, `notifications` chưa có test (`ENG-003`)
