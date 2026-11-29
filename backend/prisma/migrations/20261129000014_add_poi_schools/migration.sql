-- FR-SEARCH-002: cache danh sách trường học lấy từ OpenStreetMap.
--
-- Vì sao cache: Overpass là dịch vụ công cộng miễn phí và có giới hạn tần suất.
-- Gọi lại cho mỗi lần tìm kiếm sẽ bị chặn (và chặn cả người dùng khác).
--
-- BR-SEARCH-003: danh sách trường lấy từ OpenStreetMap, GHI NGUỒN; không tự thêm
-- trường do người dùng đề xuất (một trường không tồn tại sẽ làm sai cả kết quả
-- tìm và cả chỉ số "gần trường").
CREATE TABLE "poi_schools" (
    "id" TEXT NOT NULL,
    -- Khoá của OpenStreetMap: 'node/123456'. Dùng để không cache trùng.
    "osmId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    -- Phạm vi đã tải: ô lưới quanh toạ độ tìm kiếm, làm tròn 2 chữ số (~1km).
    -- Nhờ vậy nhiều lần tìm gần nhau dùng chung cache thay vì gọi lại.
    "gridKey" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "poi_schools_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "poi_schools_osmId_key" ON "poi_schools"("osmId");
CREATE INDEX "poi_schools_gridKey_idx" ON "poi_schools"("gridKey");
