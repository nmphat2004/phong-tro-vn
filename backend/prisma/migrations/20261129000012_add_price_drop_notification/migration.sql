-- FR-MONEY-002: thêm loại thông báo khi chủ phòng hạ giá tin.
--
-- Vì sao: người đã lưu tin phải biết giá giảm, nếu không họ tự mở lại trang mỗi
-- ngày để kiểm — không ai làm vậy.
--
-- Thêm giá trị vào CUỐI enum để không đụng thứ tự cũ (Postgres thêm giá trị enum
-- là thao tác an toàn, không viết lại bảng).
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ROOM_PRICE_DROPPED';
