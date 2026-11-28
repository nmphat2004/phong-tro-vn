-- Thêm đơn vị cho tiền nước: `Room.waterCost` từ trước lưỡng tính (có chủ ghi
-- đ/m³, có chủ ghi đ/tháng) nên không cộng được với tiền thuê (BR-MONEY-004/005).
--
-- Backfill theo phân bố dữ liệu thật của 61 phòng (đo trên Supabase):
--   waterCost = 0        → 54 phòng (không thu tiền nước)  → PER_M3, giá 0
--   waterCost = 100000   →  8 phòng → 100.000 đ/m³ là vô lý, đây là **phí tháng**
--   waterCost = 25000    →  2 phòng → đơn giá m³
--   waterCost = 15000    →  1 phòng → đơn giá m³
--
-- Ngưỡng 50.000 đồng: đ/m³ của nước sinh hoạt ở TP.HCM quanh 10.000–30.000,
-- còn phí tháng thường từ 50.000 trở lên. Phòng nào chủ dự án thấy sai thì sửa
-- trực tiếp trên giao diện chủ phòng (đã có trường chọn).
CREATE TYPE "WaterChargeType" AS ENUM ('PER_M3', 'PER_MONTH');

ALTER TABLE "rooms"
  ADD COLUMN "waterChargeType" "WaterChargeType" NOT NULL DEFAULT 'PER_M3';

UPDATE "rooms"
SET "waterChargeType" = 'PER_MONTH'
WHERE "waterCost" >= 50000;
