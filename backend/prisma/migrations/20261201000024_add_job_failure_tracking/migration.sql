-- `ENG-043`: theo dõi số lần job lỗi **liên tiếp** để chỉ báo admin khi lỗi
-- lặp lại, không báo mỗi lần.
--
-- Vì sao cần: job đêm chạy ở nền (kích hoạt bởi ping `/health`). Khi nó lỗi, hiện
-- chỉ có dòng `logger.error` trong log Render — không ai đọc log hằng ngày. Nếu
-- job lỗi 3 ngày liền thì điểm uy tín, huy hiệu giá, cảnh báo khiếu nại quá hạn
-- đều đứng yên mà không ai biết.
--
-- Vì sao đếm chứ không báo ngay lần đầu: job lỗi một lần rồi lần sau tự khỏi là
-- chuyện bình thường (mạng chập, Gemini 429). Báo ngay thì admin học cách bỏ qua.

ALTER TABLE "system_state"
    ADD COLUMN "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "lastFailureAlertAt" TIMESTAMP(3);
