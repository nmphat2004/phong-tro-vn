-- API-004: bốn cột tiền về `NUMERIC(18,2)` + `CHECK >= 0` (BR-MONEY-001, LC-006/ADR-018)
--
-- Vì sao `NUMERIC(18,2)`: 18 chữ số tổng, 2 phần lẻ = tối đa ~10 nghìn tỷ đồng,
-- thừa cho tiền thuê nhà; `DECIMAL(65,30)` cũ rộng quá mức và cho phép phần lẻ
-- 30 chữ số mà không ai dùng.
--
-- Thứ tự an toàn: siết `CHECK` **sau** khi đổi kiểu, và đổi kiểu bằng `USING`
-- làm tròn 2 phần lẻ (dữ liệu hiện tại đều là số nguyên nên không mất gì).
-- Nếu có dòng âm, migration sẽ dừng ở bước `CHECK` — đó là chủ ý: phải dọn tay.

ALTER TABLE "rooms"
  ALTER COLUMN "price" TYPE NUMERIC(18,2) USING ROUND("price", 2),
  ALTER COLUMN "electricityCost" TYPE NUMERIC(18,2) USING ROUND("electricityCost", 2),
  ALTER COLUMN "waterCost" TYPE NUMERIC(18,2) USING ROUND("waterCost", 2),
  ALTER COLUMN "deposit" TYPE NUMERIC(18,2) USING ROUND("deposit", 2);

-- BR-MONEY-003: giá thuê > 0; điện, nước, cọc >= 0
ALTER TABLE "rooms"
  ADD CONSTRAINT "rooms_price_positive" CHECK ("price" > 0),
  ADD CONSTRAINT "rooms_electricityCost_not_negative" CHECK ("electricityCost" >= 0),
  ADD CONSTRAINT "rooms_waterCost_not_negative" CHECK ("waterCost" >= 0),
  ADD CONSTRAINT "rooms_deposit_not_negative" CHECK ("deposit" >= 0);
