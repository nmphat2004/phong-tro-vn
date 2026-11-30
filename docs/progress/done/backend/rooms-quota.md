# Đã làm — backend — rooms (phần hạn mức)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Câu hướng dẫn nêu SAI kênh xác minh (`ENG-023`)

- Việc: `quotaMessage()` hướng dẫn "Xác minh **số điện thoại** để nâng hạn mức lên 10 tin", nhưng hệ thống **chỉ xác minh email** (`ENG-039`). Người dùng bị chặn ở 3 tin đi tìm ô nhập số điện thoại mà không có ở đâu cả, rồi bỏ cuộc — hạn mức thành lý do để họ rời nền tảng.
  - Sửa thành: `Xác minh email trong trang cá nhân (tab "Xác minh") để nâng hạn mức lên 10 tin, hoặc ẩn bớt tin cũ.` — có cả **đường dẫn cụ thể** để bấm vào đâu.
  - **Test cũ khẳng định đúng câu sai** (`rejects.toThrow(/Xác minh số điện thoại/)`), nên sửa test chính là sửa lỗi. Thêm `not.toThrow(/số điện thoại/)` để nó không quay lại.
  - Web đã ghi đúng ("Xác minh email") từ trước — chỉ backend sai, tức hai bên nói hai câu khác nhau cho cùng một tình huống.
- Mã: `ENG-023`, `BR-ROOM-012`; `AC-QUOTA-020`
- File: `backend/src/rooms/{rooms.quota.ts,rooms.quota.spec.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **748 test** đạt; `npx nest build` đạt
- Commit: `fix(lease): chốt tất toán thì ẩn tin đang cho thuê`
- Còn lại: nếu chốt làm SMS (`LC-009`) thì thêm kênh thật, không chỉ đổi câu chữ

### Giới hạn cứng số tin theo mức xác minh (DeepSeek Harness)

- Việc: `FR-ROOM-011` / `ENG-023`. Trước đây `fake-listing.service.ts` chỉ **trừ điểm** khi chủ đăng dồn dập — tức là **vẫn cho đăng**, trong khi giao diện ghi "Đăng tin miễn phí" không giới hạn. Người dùng hiểu sai rồi bị gắn cờ gian lận mà không biết vì sao. Nay có **giới hạn cứng** `BR-ROOM-012`: 3 tin đang hiển thị với tài khoản chưa xác minh, 10 tin với tài khoản đã xác minh; vượt thì `409` kèm hướng dẫn tăng hạn mức. Kiểm trong `createRoom` trước khi tạo; `GET /rooms/quota` trả `{ used, limit, remaining, isVerified, verificationLevel }` cho màn `/post`.
- **Quyết định thiết kế:** chỉ đếm tin `AVAILABLE` và `PENDING` (`deletedAt = null`). Tin đã cho thuê, đang ẩn, hay đã xoá mềm **không chiếm chỗ** — nếu đếm cả chúng thì chủ lâu năm đã cho thuê hết sẽ bị chặn oan dù không còn tin nào đang chạy. Có test riêng cho việc này (`AC-ROOM-021`, `AC-ROOM-025`).
- **Dùng `409` chứ không `403`:** người dùng **có** quyền đăng tin, chỉ là đã dùng hết chỗ. `403` sẽ khiến họ tưởng bị cấm tài khoản.
- Mã: `FR-ROOM-011`, `ENG-023`; `BR-ROOM-012`, `AC-ROOM-020…026`
- File: `backend/src/rooms/{rooms.quota.ts,rooms.quota.spec.ts,rooms.write.ts,rooms.service.ts,rooms.controller.ts}`, `backend/src/rooms/rooms.money.spec.ts`, `backend/test/room-quota.e2e-spec.ts`
- Kiểm: `npx jest src/rooms/rooms.quota` **16/16**; `npm test` 33 suite / **302 test**; `npm run test:e2e` **82/82** (5 ca hạn mức: hạn mức 3 lúc đầu, tin thứ 4 bị `409`, đánh dấu đã thuê/ẩn tin thì giải phóng chỗ); `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **web chưa hiện** "còn 3/10 tin" trên `/post` (`SCR-ROOM-04` — API đã sẵn); (2) **chưa có đường xác minh số điện thoại** nên tài khoản nào cũng ở mức `UNVERIFIED` với hạn mức 3 — hiện phải sửa `users.isVerified` bằng tay trong CSDL; đây là chặn thật cho `FR-ROOM-011` dùng được trong thực tế; (3) `fake-listing.service.ts` **vẫn còn** phạt điểm theo số tin/tuần — `BR-FRAUD-009` nói nó chỉ là "tín hiệu phụ", nên giữ nguyên không gỡ.
