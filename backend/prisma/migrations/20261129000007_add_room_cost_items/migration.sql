-- FR-MONEY-001 (phần còn lại): các khoản chi phí ngoài tiền thuê.
--
-- Vấn đề: tin đăng chỉ ghi giá thuê, điện, nước. Người thuê không biết internet,
-- gửi xe, phí quản lý, rác tốn bao nhiêu → vào ở mới bị "sốc" vì tổng thực cao
-- hơn nhiều. Khối hiện tại trên /rooms/[id] chỉ cộng thuê + cọc, nên chưa trả
-- lời được câu hỏi thật của người dùng: mỗi tháng tôi phải trả bao nhiêu?
--
-- `Kind` đóng dải để cộng nhóm và thống kê được, không cho chuỗi tự do.
CREATE TYPE "CostKind" AS ENUM (
  'RENT',
  'ELECTRICITY',
  'WATER',
  'INTERNET',
  'PARKING',
  'MANAGEMENT',
  'GARBAGE',
  'OTHER'
);

-- Đơn vị của khoản chi phí — QUYẾT ĐỊNH CỐT LÕI của bảng này.
--
-- Nhờ có đơn vị mà hệ thống biết khoản nào cộng thẳng vào tổng tháng và khoản
-- nào phải nhân với mức sử dụng trước (`BR-MONEY-004`, `BR-MONEY-005`). Không có
-- cột này thì lại quay về lỗi cũ: cộng đồng với đồng/kWh.
CREATE TYPE "CostUnit" AS ENUM (
  'PER_MONTH',
  'PER_KWH',
  'PER_M3',
  'PER_PERSON',
  'ONE_TIME'
);

CREATE TABLE "room_cost_items" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "kind" "CostKind" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "unit" "CostUnit" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "room_cost_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "room_cost_items_roomId_idx" ON "room_cost_items"("roomId");

-- BR-MONEY-001: không có khoản chi phí âm
ALTER TABLE "room_cost_items"
  ADD CONSTRAINT "room_cost_items_amount_non_negative" CHECK ("amount" >= 0);

-- BR-MONEY-008: không cộng khoản trả một lần vào tổng tháng. Chặn ngay ở CSDL
-- cho khoản `ONE_TIME` không được khai là đơn vị tháng — hai cột phải khớp nhau.
ALTER TABLE "room_cost_items"
  ADD CONSTRAINT "room_cost_items_one_time_unit"
  CHECK (
    ("unit" = 'ONE_TIME' AND "kind" IN ('OTHER'))
    OR ("unit" <> 'ONE_TIME')
  );

ALTER TABLE "room_cost_items"
  ADD CONSTRAINT "room_cost_items_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
