-- `ENG-037`: câu hỏi/đáp dưới đánh giá được duyệt thì báo cho người đã viết.
--
-- Vì sao cần: `moderateQuestion`/`moderateAnswer` chỉ đổi `status`. Người hỏi
-- không biết câu mình đã hiện công khai hay bị từ chối, người trả lời cũng vậy —
-- họ tưởng mình bị bỏ qua. Cùng lỗi đã sửa cho khiếu nại (`DISPUTE_RESOLVED`).
--
-- Dùng lại `NotificationType` hiện có là không được: thông báo này khác nghĩa với
-- các loại đang có, và người dùng cần tắt/bật riêng nếu muốn. Thêm hai giá trị.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'QA_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'QA_REJECTED';
