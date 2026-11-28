-- API-006: bỏ cột `Conversation.ownerId` — chủ phòng suy ra từ `Room.ownerId`.
--
-- Vì sao bỏ: cột này chép `Room.ownerId` lúc tạo hội thoại và không có ràng
-- buộc, nên khi phòng đổi chủ thì lệch — chủ mới không thấy hội thoại của phòng
-- mình, còn chủ cũ vẫn đọc được chat của phòng người khác. Code đã đọc qua quan
-- hệ từ trước; migration này chỉ dọn cột.
--
-- Kiểm dữ liệu trước khi xoá: cột này đã đồng bộ với `rooms.ownerId` chưa?
-- Nếu có dòng lệch thì vẫn xoá được (không mất thông tin, vì sự thật nằm ở
-- `rooms.ownerId`), nhưng cần biết để báo cáo.
DO $$
DECLARE
  lech bigint;
BEGIN
  SELECT count(*) INTO lech
  FROM conversations c
  JOIN rooms r ON r.id = c."roomId"
  WHERE c."ownerId" <> r."ownerId";

  IF lech > 0 THEN
    RAISE NOTICE 'API-006: % hội thoại có ownerId lệch rooms.ownerId — dùng rooms.ownerId làm chuẩn', lech;
  END IF;
END $$;

-- Ràng buộc khoá ngoại cũ tự mất khi xoá cột; xoá index đi kèm nếu còn.
DROP INDEX IF EXISTS "conversations_ownerId_idx";

ALTER TABLE "conversations" DROP COLUMN "ownerId";
