# Backend — hạ tầng chạy job và thông báo (ENG-043, ENG-030, ENG-036)

### Cảnh báo khi job đêm lỗi liên tiếp (`ENG-043`)

- Việc: job đêm chạy ở nền, lỗi chỉ vào `logger.error` — **không ai đọc log Render hằng ngày**. Job lỗi 3 ngày liền thì điểm uy tín, huy hiệu giá, cảnh báo khiếu nại quá hạn đều đứng yên mà không ai biết.
- Làm gì: thêm `consecutiveFailures` + `lastFailureAlertAt` vào `system_state`; `markNightlyFailed()` tăng bộ đếm và **không** ghi `lastRunAt` (dữ liệu vẫn cũ, phải thử lại); `shouldAlertFailure()` chỉ báo khi ≥ 3 lần **và** chưa báo trong 20 giờ. `/health` gửi thông báo cho admin có `review.moderate` kèm số lần lỗi và lỗi gần nhất.
- **Vì sao đếm chứ không báo ngay:** job lỗi một lần rồi tự khỏi là bình thường (mạng chập, Gemini 429). Báo mỗi lần thì admin học cách bỏ qua — đúng thứ cần tránh.
- **Vì sao có `lastFailureAlertAt`:** không có nó thì mỗi lần ping (10 phút) lại gửi một thông báo vì job vẫn lỗi và vẫn quá hạn — hàng trăm thông báo/ngày.
- Mã: `ENG-043`; `AC-CRON-020…023`. File: `src/common/lazy-cron.ts`, `src/common/health.controller.ts`, migration `20261201000024_add_job_failure_tracking`.
- Kiểm: `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test` 809 đạt, `npm run test:e2e` 138/138, `npx nest build` đạt. `/health` trả `job.consecutiveFailures`.

### Báo người đã lưu tin khi tin đã cho thuê (`ENG-030`)

- Việc: người bấm "Lưu tin" đang cân nhắc thuê; khi chủ phòng đánh dấu đã cho thuê mà không báo thì họ vẫn tưởng còn và tiếp tục nhắn hỏi — chủ phòng phải trả lời "hết rồi" nhiều lần.
- Làm gì: `notifySavedRoomRented()` gọi trong `changeOwnerRoomStatus` khi `AVAILABLE → RENTED`. Dùng `NotificationType.SAVED_ROOM` (đã có) thay vì thêm giá trị mới.
- **Vì sao gửi một lần, không cần cột đánh dấu:** chuyển `AVAILABLE → RENTED` là một chiều theo bảng `BR-ROOM-005`, nên trạng thái chính là dấu.
- **Vì sao lỗi gửi không chặn:** đổi trạng thái là việc chính của chủ phòng. Một người lưu tin có dữ liệu hỏng không được làm chủ phòng không đánh dấu được tin.
- Mã: `ENG-030`, `FR-ROOM-008`, `BR-ROOM-005`; `AC-ROOM-060…063`. File: `src/rooms/rooms.rented-notify.ts`, `src/rooms/rooms.write.ts`, `src/rooms/rooms.service.ts`.
- Kiểm thật: renter lưu tin → landlord đánh dấu `RENTED` → `unread` 0 → 1 với `type=SAVED_ROOM`, link `/rooms/<id>`.

### Chat ở ghép: đọc/chưa đọc + thông báo (`ENG-036`)

- Việc: chat chính đã có mốc đọc, chat ở ghép thì chưa — hai chỗ cư xử khác nhau dù cùng là "nhắn tin", và người dùng không biết ai đang chờ trả lời.
- Làm gì: `lastReadAtA`/`lastReadAtB` trên `roommate_conversations`; `unreadCount` trong `listRoommateConversations` (chỉ đếm tin của **bên kia**); `PATCH /roommates/conversations/:id/read`; thông báo `NEW_MESSAGE` khi gửi tin.
- **Vì sao ghi mốc theo tin MỚI NHẤT chứ không `now()`:** tin đến đúng lúc đang mở sẽ bị coi là đã đọc dù chưa thấy — biến mất khỏi bộ đếm mà không ai đọc.
- **Vì sao chỉ báo khi bên kia đang thực sự chưa đọc:** nếu họ vừa mở (mốc đọc = tin cuối) thì đang ngồi trong cuộc, thông báo chỉ làm phiền.
- Mã: `ENG-036`, `BR-REC-001`, `BR-REC-002`; `AC-REC-060…066`. File: `src/recommendation/roommate-chat.ts`, `src/recommendation/roommate.controller.ts`, migration `20261201000025_add_roommate_read_state`.
- Kiểm thật: A gửi tin → B `unread=1` → B đánh dấu đọc → `unread=0`; A luôn `unread=0` (tin mình gửi không tính).

### Người chọn `OTHER` không bị lọc thành danh sách rỗng (`ENG-036`)

- Việc: `sameGenderOnly` với nhãn `OTHER` nghĩa là chỉ còn người cũng chọn `OTHER` — nhóm rất nhỏ, gần như luôn rỗng. Trả rỗng im lặng là lỗi khó hiểu nhất.
- Làm gì: `listSuggestions` **bỏ qua** bộ lọc giới khi `gender === 'OTHER'`; web hiện chú thích "Chọn Khác nên bộ lọc này không áp dụng" thay vì im lặng.
- Mã: `ENG-036`; `AC-REC-070/071`. File: `src/recommendation/roommate.ts`, `frontend/src/components/room/roommate-finder.tsx`, `frontend/src/lib/messages/roommate.ts`.

### Kiểm AI soạn tin từ ảnh với ảnh + khoá Gemini thật (`ENG-038`)

- Việc: trước đây chỉ kiểm nhánh hạ cấp (ảnh giả, không gọi mô hình).
- Kiểm: `POST /rooms/draft-from-images` với `frontend/public/hero_apartment.png` (749 KB, multipart, field `files`) và khoá Gemini thật trong `.env` → **HTTP 201**, `aiUsed: true`.
- Kết quả AI (tiếng Việt, mô tả đúng ảnh): tiêu đề "Căn hộ hiện đại tràn ngập ánh sáng tự nhiên…", mô tả nhắc đúng cửa kính sàn-trần, sofa, bàn trà, kệ gỗ, sàn gỗ sáng màu, điều hoà âm trần; `type: apartment`, `area: 50`, amenities `["Đầy đủ nội thất","Kệ bếp","Điều hoà"]`.
- **`withheld` chặn đúng `price`, `address`, `deposit`** — `ADR-012` "máy chỉ đề xuất" hoạt động thật, máy không đoán tiền.
- Ghi chú: endpoint nhận `multipart/form-data` field `files`, **không** nhận JSON base64 (`413` với ảnh 749 KB).
