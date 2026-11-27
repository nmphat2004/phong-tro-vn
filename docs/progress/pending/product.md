# Chờ chốt — nghiệp vụ

> **Tóm tắt:** Sáu câu hỏi nghiệp vụ và pháp lý phải trả lời trước khi mở cho người thuê thật: xác minh "đã thuê" bằng cách nào, có thu phí chủ phòng không, đăng tin có miễn phí không, giữ dữ liệu cá nhân bao lâu, xử lý tin bị xóa thế nào, và trách nhiệm khi tư vấn giá sai.
> **Đọc khi:** Chuẩn bị mở công khai, hoặc code tính năng ở [features-roadmap.md](../../proposals/features-roadmap.md) có nhắc `LC-…`.
> **Không cần đọc nếu:** Việc chỉ sửa lỗi kỹ thuật, không đổi chính sách với người dùng.

Cách ghi trạng thái và chốt: [README.md](README.md). Câu hỏi công nghệ ở [tech.md](tech.md). Quy tắc nghiệp vụ đã có mã ở [business-rules.md](../../business-rules.md).

## LC-007 — Xác minh "đã thuê" bằng cách nào

- **Hoàn cảnh:** `Review.rentalVerified` có trong schema nhưng `reviews.service.ts:219` luôn gán `true` khi có hội thoại — nghĩa là "đã nhắn tin", không phải "đã thuê". Người chưa thuê vẫn đánh giá được, làm sai cả cột đó và uy tín chủ phòng.
- **Đề xuất:** ba mức, ghi rõ trên nhãn: (1) đã nhắn tin, (2) chủ phòng xác nhận đã cho thuê, (3) chủ phòng và người thuê cùng xác nhận. Chỉ mức 2–3 được gắn huy hiệu "đã thuê". Không đòi hợp đồng ở đợt đầu.
- **Ảnh hưởng:** `BR-REVIEW-002`, roadmap `FR-TRUST-002`, đợt 1 mục 1.1.
- **Trạng thái:** chờ chốt.

## LC-008 — Có thu phí chủ phòng không, thu bằng cách nào

- **Hoàn cảnh:** chưa có bảng hay trường nào về phí, gói tin, hay số dư trong `schema.prisma`. README ghi VNPay/MoMo "(future)".
- **Đề xuất:** giai đoạn đầu **miễn phí hoàn toàn**; đo nhu cầu trước. Nếu thu: thu phí đăng tin theo lượt, **không** thu theo phần trăm giá thuê (dễ bị coi là môi giới, phát sinh nghĩa vụ pháp lý). Thanh toán trực tuyến thật cần pháp lý (hợp đồng, hóa đơn, đăng ký với cổng) — tách thành việc riêng.
- **Ảnh hưởng:** roadmap `FR-MONEY-006` (bảo vệ cọc) chỉ đề xuất, không làm khi chưa chốt; quyết định này chặn mọi tính năng có tiền chạy qua nền tảng.
- **Trạng thái:** chờ chốt.

## LC-009 — Đăng tin có miễn phí và có giới hạn số tin không

- **Hoàn cảnh:** `fake-listing.service.ts:115-135` phạt điểm khi một chủ đăng trên 5 tin/tuần (8 điểm) hoặc trên 10 tin (15 điểm), nhưng không có giới hạn cứng; giao diện ghi "Đăng tin miễn phí" (`components/layouts/header.tsx:311`).
- **Đề xuất:** miễn phí, nhưng giới hạn cứng **10 tin đang hiển thị** mỗi tài khoản đã xác minh số điện thoại, và **3 tin** với tài khoản chưa xác minh. Vượt thì từ chối, không chỉ phạt điểm.
- **Ảnh hưởng:** `BR-ROOM-001`, `BR-FRAUD-001`; roadmap đợt 1 mục 1.4.
- **Trạng thái:** chờ chốt.

## LC-010 — Dữ liệu cá nhân lưu bao lâu, xóa thế nào

- **Hoàn cảnh:** `Review.ipAddress` lưu địa chỉ IP (`schema.prisma:134`); `Message.content` là tin nhắn riêng; `User.isDeleted` là cờ chứ không xóa dữ liệu; xóa `Room` cascade xóa luôn chat và đánh giá. Không có chính sách lưu trữ nào trong repo.
- **Đề xuất:** IP chỉ lưu 90 ngày rồi xóa tự động (job); tin nhắn giữ 24 tháng; tài khoản bị khóa thì giữ 12 tháng rồi ẩn danh hóa (đổi tên/email thành dấu, giữ đánh giá dạng "người dùng đã xóa"). Cần chính sách hiển thị công khai cho người thuê đọc.
- **Ảnh hưởng:** `BR-DATA-001`, `BR-DATA-002`; roadmap đợt 1 mục 1.3 (khiếu nại) cần biết thời hạn lưu bằng chứng.
- **Trạng thái:** chờ chốt.

## LC-011 — Tin bị ẩn hoặc bị xóa: có chứng từ không

- **Hoàn cảnh:** `rooms.service.ts:152-162` xóa cứng phòng và cascade `reviews`, `conversations`, `reports`. Khi người thuê khiếu nại "chủ phòng xóa tin để trốn đánh giá", không còn gì để đối chiếu.
- **Đề xuất:** chuyển sang ẩn mềm (`RoomStatus.HIDDEN` + cột `deletedAt`); chỉ xóa cứng dữ liệu sau thời hạn ở LC-010.
- **Ảnh hưởng:** `API-007`, roadmap đợt 1 mục 1.3.
- **Trạng thái:** chờ chốt.

## LC-012 — Tư vấn giá (định giá, huy hiệu "giá hợp lý") có trách nhiệm gì

- **Hoàn cảnh:** `price-estimator.service.ts` trả khoảng giá, gọi Gemini; hiển thị trên `/rooms/[id]`. Nếu người thuê dựa vào con số đó để quyết định và sai lệch lớn, cần biết mức trách nhiệm của nền tảng.
- **Đề xuất:** luôn ghi "đây là ước lượng tham khảo từ dữ liệu tin đăng, không phải định giá chính thức"; không hiển thị điểm xác suất; không cam kết đúng. Ghi kèm số mẫu (`n=<số>`) và phương pháp.
- **Ảnh hưởng:** `BR-PRICE-001`, roadmap đợt 2 mục 2.2 (huy hiệu giá).
- **Trạng thái:** chờ chốt.
