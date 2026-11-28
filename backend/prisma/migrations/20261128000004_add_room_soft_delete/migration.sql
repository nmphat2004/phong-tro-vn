-- API-007: xoá mềm phòng, giữ chứng từ khi khách khiếu nại (BR-ROOM-008, LC-011)
--
-- `deletedAt` NULL = phòng còn hiệu lực. Có giá trị = đã xoá nhưng dữ liệu và
-- các bảng con (đánh giá, hội thoại, báo cáo) vẫn còn để đối chiếu.
ALTER TABLE "rooms" ADD COLUMN "deletedAt" TIMESTAMP(3);

-- Truy vấn thường lọc `deletedAt IS NULL`; đánh index để không quét toàn bảng.
CREATE INDEX "rooms_deletedAt_idx" ON "rooms"("deletedAt");
