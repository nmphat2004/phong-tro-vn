-- `ENG-036`: đánh dấu đã đọc cho chat ở ghép.
--
-- Vì sao cần: không có mốc đọc thì mỗi lần mở hộp thư đều phải tải lại toàn bộ
-- tin và người dùng không biết ai đang chờ trả lời. Chat chính (`Message`) đã có
-- mốc đọc; chat ở ghép thì chưa, nên hai chỗ cư xử khác nhau dù cùng là "nhắn tin".
--
-- Chỉ cần mốc thời gian gần nhất của mỗi bên, không cần bảng đánh dấu từng tin:
-- mọi tin cũ hơn mốc là đã đọc, mọi tin mới hơn là chưa.

ALTER TABLE "roommate_conversations"
    ADD COLUMN "lastReadAtA" TIMESTAMP(3),
    ADD COLUMN "lastReadAtB" TIMESTAMP(3);
