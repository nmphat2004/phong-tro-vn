-- ENG-016 + ENG-009: lưu kết quả chấm gian lận và cấp năng lực bổ sung

-- ENG-016: `fraudAnalyzedAt` cho biết tin đã được chấm lúc nào. NULL = chưa
-- chấm được lần nào (kể cả khi lỗi), nên admin biết tin nào cần chấm lại thay
-- vì chấm lại toàn bộ mỗi lần mở danh sách.
ALTER TABLE "rooms" ADD COLUMN "fraudAnalyzedAt" TIMESTAMP(3);

-- ENG-009 (`ADR-011`): năng lực cấp thêm ngoài bộ mặc định của `role`.
-- Mặc định `{}` (rỗng) để giữ nguyên hành vi: suy từ `role`.
ALTER TABLE "users" ADD COLUMN "capabilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
