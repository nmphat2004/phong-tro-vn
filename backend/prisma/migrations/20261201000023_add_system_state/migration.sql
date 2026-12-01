-- `ENG-043`: bảng ghi mốc chạy job định kỳ.
--
-- Vì sao cần: `@Cron` chạy TRONG TIẾN TRÌNH nên chỉ bắn khi process sống đúng
-- giây phút đó. Trên Render free, instance ngủ sau 15 phút không có request và
-- tự restart bất cứ lúc nào (deploy, thu hồi tài nguyên, maintenance). Ba ngày
-- liền job 9:00 sáng đều lỡ: hai lần vì service ngủ, một lần vì Render restart
-- lúc 10:16 (log cho thấy instance chỉ sống từ 03:16 UTC).
--
-- Không có bảng này thì không ai biết job đã chạy hôm nay chưa, và không có cách
-- chặn hai lần chạy chồng nhau khi cron ngoài gọi lại trong lúc job trước chưa
-- xong (job mất ~8,5 phút).
--
-- Một dòng cho mỗi loại job: thêm job khác thì thêm `key`, không thêm bảng.

CREATE TABLE "system_state" (
    "key" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "runningSince" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_state_pkey" PRIMARY KEY ("key")
);
