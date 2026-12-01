# Frontend — admin, hồ sơ và ảnh (ENG-037, ENG-022, WEB-009)

### Lọc theo khoảng ngày + duyệt hàng loạt ở `/admin/qa` (`ENG-037`)

- Việc: khi tồn nhiều câu hỏi/đáp, admin cần xử lý **theo lô** ("câu hỏi tuần trước") chứ không duyệt rải rác. Không lọc được theo ngày thì phải cuộn tay để tìm mốc và không kiểm được hàng chờ có cũ không.
- Làm gì: hai ô `type="date"` (`from`/`to`, có `aria-label`), gửi lên `GET /reviews/queue`; nút "Duyệt tất cả đang hiện" gọi `POST /reviews/queue/approve-all`.
- **Vì sao `to` tính hết ngày:** backend dùng `lt` mốc **ngày kế tiếp** chứ không `lte` mốc 00:00 ngày đó — nhập "đến 30/11" phải gồm cả ngày 30/11; dùng `lte` sẽ mất toàn bộ bản ghi trong ngày 30.
- **Vì sao chỉ duyệt trong phạm vi đang lọc:** duyệt cả bảng thì một cú bấm sai xoá mất việc của người khác, không lấy lại được. Nút có `window.confirm`.
- Mã: `ENG-037`, `BR-ADMIN-007`; `AC-QA-040…045`. File: `app/(admin)/admin/qa/page.tsx`, `lib/api/review.api.ts`, `lib/messages/qa-moderation.ts`, backend `src/reviews/review-qa.admin.ts`.
- Kiểm thật: request có `?status=PENDING&from=2026-11-01`; admin `200`, người thường `403`, chưa đăng nhập `401`.
- **Lỗi tự gây và tự sửa:** route mới thiếu `@UseGuards(JwtGuard)` → `req.user` undefined → `can()` ném `TypeError` và trả **500** thay vì `401/403` ở cả ba trường hợp. Phát hiện khi gọi thật, không phải khi đọc code.

### Lightbox ảnh phiếu sửa chữa (`WEB-009`)

- Việc: ảnh hiện trạng là **bằng chứng** khi tranh chấp "sửa rồi hay chưa". Trước đây bấm là mở tab mới, phải đóng tab rồi quay lại đúng phiếu — mất ngữ cảnh đúng lúc cần đối chiếu nhiều ảnh.
- Làm gì: `ImageLightbox` (dùng chung, không thêm thư viện), mở tại chỗ; phím ←/→ để chuyển, Esc để đóng, đếm `n / total`, đi vòng. State đặt ở `TicketList` để chỉ một lightbox mở tại một thời điểm.
- Mã: `WEB-009`, `BR-LEASE-009`. File: `components/common/image-lightbox.tsx`, `components/room/ticket-list.tsx` (331 dòng, dưới trần 500).

### Tab `Uy tín` trong hồ sơ (`ENG-022`)

- Việc: điểm uy tín chỉ hiện trên **trang tin**, cho người khác xem. Chủ phòng không có chỗ nào xem điểm của mình nên không biết thành phần nào đang kéo điểm xuống.
- Làm gì: tab `trust` → `/profile?tab=trust`, `TrustSummary`: điểm 0–100, thanh từng thành phần, lịch sử 5 mốc gần nhất. `BR-TRUST-006`: thiếu mẫu thì **không hiện điểm**, chỉ nói cần thêm gì và hiện có bao nhiêu.
- **Hai lỗi tự gây, phát hiện bằng ảnh chụp màn hình (không phải đọc code):**
  1. Hiện `contribution / weight` → ra "7.1 / 5", thanh tràn hết chiều rộng. Nguyên nhân: backend trả `weight` là trọng số **gốc** còn `contribution` tính theo trọng số **đã chia lại** khi thiếu thành phần — hai thang khác nhau. Sửa: hiện `contribution` trên thang 100.
  2. Lịch sử hiện `—` cho điểm `null` → người dùng không hiểu đó là "không có dữ liệu" hay "lỗi". Sửa: ghi "chưa đủ mẫu".
- **Lỗi khác tự gây:** ghi đè `lib/messages/trust.ts` (đang dùng ở `landlord-trust-block`) làm vỡ 6 trường. Phát hiện bằng `tsc`, khôi phục bằng `git checkout`, tách file mới `my-trust.ts`.
- Mã: `ENG-022`, `FR-TRUST-003`, `BR-TRUST-006`; `SCR-USER-02`. File: `components/profiles/trust-summary.tsx`, `lib/messages/my-trust.ts`, `lib/api/trust.api.ts`, `app/(main)/profile/page.tsx`.
- Kiểm thật: tab hiện đúng, tiêu đề + 4 thành phần + số mẫu; sau khi sửa không còn "7.1 / 5", thanh không tràn, lịch sử ghi "chưa đủ mẫu".
