-- API-005: một người chỉ báo một phòng một lần (BR-ROOM-009)
-- Chặn trùng ở CSDL thay vì chỉ `findFirst` rồi `create` ở ứng dụng (hai lần
-- gửi song song vẫn lọt). Trước khi chạy, dữ liệu đã được kiểm không có dòng
-- trùng; nếu có, câu lệnh sẽ báo lỗi và phải dọn tay trước.
CREATE UNIQUE INDEX "reports_roomId_reporterId_key" ON "reports"("roomId", "reporterId");
