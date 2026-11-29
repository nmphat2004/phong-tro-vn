# Đã làm — backend — trust (job đêm)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Job đêm tính lại điểm uy tín và ước lượng giá (DeepSeek Harness)

- Việc: nối hai việc đã ghi chặn thành job theo lịch bằng `@nestjs/schedule` (đã được đồng ý thêm gói). `MaintenanceJob` chạy **02:00 mỗi ngày**, tính lại điểm uy tín mọi chủ phòng và ước lượng giá cho tin chưa có hoặc cũ quá 30 ngày.
- **Vì sao job, không tính lúc xem:** tính lúc xem thì mỗi lần mở tin là một lần chạy mô hình — tốn kém và **không ổn định** (hai lần xem ra hai số khác nhau, người dùng mất tin).
- **Quyết định cốt lõi — lỗi một chủ không được làm hỏng cả đêm:** mỗi chủ/tin tính trong `try` riêng, lỗi ghi log rồi đi tiếp. Nếu để lỗi ném lên, Nest dừng job và từ đó **không ai** được tính lại nữa — hỏng im lặng, tệ hơn hỏng ồn ào. Có test riêng (`AC-JOB-002`).
- Ước lượng giá **bỏ qua** tin thiếu toạ độ hoặc diện tích, và tin không có lân cận — lưu một con số bịa còn tệ hơn không có huy hiệu. `BR-PRICE-010` sẽ ẩn huy hiệu nếu dưới 5 mẫu nên số thô không thành lời khẳng định sai.
- `DISABLE_CRON=true` để tắt job trong test và môi trường không cần.
- Mã: `FR-TRUST-003`, `FR-PRICE-004`; `AC-JOB-001…004`
- File: `backend/src/trust/{maintenance.job.ts,maintenance.job.spec.ts,trust.module.ts}`, `backend/src/app.module.ts`, `backend/src/analytics/analytics.module.ts`
- Kiểm: `npx jest src/trust` **24/24**; `npm test` 42 suite / **462 test**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` + `npm run build` sạch
- Commit: chưa commit
- Còn lại: (1) **chưa chạy thật job** trên môi trường thật để xem thời gian chạy (với ~200 tin thì ước lượng chạy vài phút — cần theo dõi lần đầu); (2) ước lượng giá hiện dùng **trung vị giá các tin cùng diện tích ±30% toàn quốc**, chưa lọc theo vị trí — nên bổ sung lọc theo quận khi có dữ liệu; (3) chưa có endpoint admin để chạy job tay.
