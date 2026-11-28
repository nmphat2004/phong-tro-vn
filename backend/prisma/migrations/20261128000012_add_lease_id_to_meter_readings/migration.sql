-- FR-LEASE-003 đầy đủ: chỉ số gắn **hợp đồng** thay vì chỉ gắn phòng.
--
-- Trước đây (bản gọn) chỉ số gắn `roomId`, nên không biết ai là người thuê để
-- cho họ xem. Giờ có `lease_contracts`, thêm `leaseId`:
--   - Có `leaseId`: chỉ số của kỳ thuê đó — người thuê trong hợp đồng xem được.
--   - Không có `leaseId`: chỉ số ghi rời của phòng (dữ liệu cũ, chủ phòng vẫn xem).
--
-- Cột cũ `roomId` **giữ nguyên** vì nó vẫn là khoá tra cứu chính (một phòng có
-- nhiều kỳ thuê; hỏi "chỉ số của phòng này" vẫn cần `roomId`), và để không phải
-- chuyển dữ liệu đang có.
ALTER TABLE "meter_readings" ADD COLUMN "leaseId" TEXT;

-- Duy nhất một chỉ số mỗi hợp đồng mỗi loại mỗi tháng (thay cho unique theo phòng
-- khi đã biết hợp đồng). Giữ unique cũ cho dòng không gắn hợp đồng.
CREATE UNIQUE INDEX "meter_readings_leaseId_kind_period_key"
  ON "meter_readings"("leaseId", "kind", "period")
  WHERE "leaseId" IS NOT NULL;

CREATE INDEX "meter_readings_leaseId_idx" ON "meter_readings"("leaseId");

ALTER TABLE "meter_readings"
  ADD CONSTRAINT "meter_readings_leaseId_fkey"
  FOREIGN KEY ("leaseId") REFERENCES "lease_contracts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
