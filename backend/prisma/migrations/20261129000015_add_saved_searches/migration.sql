-- FR-REC-008: lưu bộ lọc tìm kiếm và cảnh báo phòng mới.
--
-- Vì sao: người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng bị người
-- khác lấy trước — họ chỉ biết khi đã muộn.
--
-- BR-REC-003: tối đa MỘT thông báo/ngày/bộ lọc, gộp nhiều phòng. Báo riêng từng
-- phòng sẽ làm người ta tắt thông báo sau ngày đầu.
CREATE TABLE "saved_searches" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    -- Tên người dùng đặt để phân biệt các bộ lọc
    "name" TEXT NOT NULL,
    -- Bộ lọc dạng JSONB: đúng các trường của SearchRoomDto
    "filters" JSONB NOT NULL,
    -- 0 = tắt cảnh báo (BR-REC-003 vẫn áp nếu bật)
    "notifyEnabled" BOOLEAN NOT NULL DEFAULT true,
    -- Mốc thông báo gần nhất: dùng để chặn nhiều hơn 1 lần/ngày
    "lastNotifiedAt" TIMESTAMP(3),
    -- Tin mới nhất đã báo, để không báo lại cùng tin
    "lastSeenRoomId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_searches_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "saved_searches_userId_createdAt_idx"
  ON "saved_searches"("userId", "createdAt");

-- Một người chỉ lưu tối đa 20 bộ lọc: nhiều hơn thì họ không đọc hết thông báo,
-- và mỗi bộ lọc là một lần quét toàn bảng tin mỗi ngày.
ALTER TABLE "saved_searches"
  ADD CONSTRAINT "saved_searches_name_not_empty"
  CHECK (length(trim("name")) > 0);

ALTER TABLE "saved_searches"
  ADD CONSTRAINT "saved_searches_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
