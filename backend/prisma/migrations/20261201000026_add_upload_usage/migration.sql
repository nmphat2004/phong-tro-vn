-- `ENG-041`: hạn mức số ảnh tải lên **theo tài khoản mỗi ngày**.
--
-- Vì sao cần: `@Throttle` hiện chỉ giới hạn 20 request/phút **mỗi IP**. Giới hạn đó
-- chặn một máy gửi dồn, nhưng không chặn được một tài khoản dùng nhiều IP (mạng di
-- động đổi IP liên tục, VPN) đẩy ảnh lên CDN trong nhiều giờ. Băng thông và dung
-- lượng CDN là tiền thật, và ảnh người lạ nằm trên tên miền của mình là rủi ro nội
-- dung.
--
-- Khoá chính là cặp (userId, day): chỉ cần đếm theo ngày, và khoá ghép cho phép
-- `upsert` + `increment` nguyên tử — hai request đồng thời không cùng đọc một con
-- số rồi cùng ghi đè (dùng findUnique rồi update sẽ đếm thiếu khi chạy song song).
--
-- `day` là `YYYY-MM-DD` theo giờ **Việt Nam** (UTC+7), không phải UTC: hạn mức "mỗi
-- ngày" phải reset lúc nửa đêm giờ Việt Nam. Dùng ngày UTC thì hạn mức reset lúc 7
-- giờ sáng, chặn người dùng giữa buổi tối.

CREATE TABLE "upload_usage" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "upload_usage_pkey" PRIMARY KEY ("userId", "day")
);

ALTER TABLE "upload_usage"
    ADD CONSTRAINT "upload_usage_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
