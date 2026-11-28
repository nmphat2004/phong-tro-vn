# Đề xuất tính năng — 4 đợt

> **Tóm tắt:** 23 tính năng mở rộng ngoài CRUD, chia 4 đợt theo thứ tự làm được: (1) niềm tin, (2) tiền, (3) vòng đời thuê, (4) tìm phòng và AI. Mỗi tính năng có mã `FR-…`, bài toán, luồng chính, bảng/API phải thêm, mã `BR` phải cấp, màn `SCR`, độ lớn và điều kiện chặn.
> **Đọc khi:** Chọn tính năng tiếp theo, ước lượng việc, hoặc cần biết một tính năng đã có mã gì để không cấp trùng.
> **Không cần đọc nếu:** Chỉ sửa lỗi trong tính năng đã có (đọc `docs/domains/<module>/domain.md`).

Đây là **lộ trình đề xuất** ngoài CRUD (chưa có code). `LC-001…LC-012` đã chốt ở [pending/product.md](../progress/pending/product.md) và [pending/tech.md](../progress/pending/tech.md); `BR-ROOM-012`, `BR-PRICE-009`, `BR-TRUST-001…003` đã được cấp vào [business-rules.md](../business-rules.md). Trước khi làm một tính năng phải:

1. Kiểm trạng thái `LC-…` đã chốt ở [pending/product.md](../progress/pending/product.md) hoặc [pending/tech.md](../progress/pending/tech.md).
2. Cấp mã `BR-…` còn thiếu trong [business-rules.md](../business-rules.md) — mã chưa có trong file luật chỉ là **dự kiến**.
3. Ghi một ADR nếu tính năng đổi kiến trúc, thêm dịch vụ ngoài, hoặc thêm bảng có dữ liệu nhạy cảm.
4. Thêm dòng việc vào [todo/backend.md](../progress/todo/backend.md) hay [todo/frontend.md](../progress/todo/frontend.md) với mã `ENG-`/`WEB-` mới.

Mã `FR` đã dùng ở tài liệu miền (không cấp lại): `FR-TRUST-002` = sổ xác minh đã thuê, `FR-MONEY-001` = tổng chi phí tháng, `FR-PRICE-004` = huy hiệu giá hợp lý, `FR-SEARCH-001` = thời gian đi làm, `FR-UPLOAD-007` = kiểm EXIF, `FR-REC-007/008` = ghép ở ghép và lưu tìm kiếm, `FR-REC-009` = so sánh phòng, `FR-AI-001` = tóm tắt đánh giá bằng AI. Bảng dưới dùng đúng các mã đó để bốn tài liệu không đá nhau.

## Nguyên tắc chung cho mọi đợt

- **Một backend, một deployable.** Không tách microservice, không thêm hàng đợi sự kiện, không dựng dịch vụ riêng cho từng tính năng ([ADR-001](../architecture/decisions.md)). Module mới là một thư mục trong `backend/src/`, cùng Prisma, cùng PostgreSQL.
- **Không để máy quyết việc có tiền hoặc việc kiện tụng.** Máy tính, gợi ý, chấm điểm; người xác nhận ([ADR-012](../architecture/decisions.md), `BR-MONEY-…`, `BR-LEASE-006`).
- **Không chuyển tiền.** Không ví, không giữ cọc, không thanh toán hộ (`LC-008` đã chốt tại [ADR-019](../architecture/decisions.md)). Chỉ ghi nhận "hai bên xác nhận đã chuyển".
- **Mọi tính năng mới đi kèm test** cho luật nghiệp vụ của nó (`ADR-016`); đợt 1 ưu tiên chạy sau test của `reviews` và `fraud` (`ENG-003`).
- **Độ lớn:** S ≤ 3 ngày, M ≤ 1 tuần, L ≤ 2 tuần cho một người đã quen code. Chỉ là ước lượng, không phải cam kết.

---

# Đợt 1 — Niềm tin

Mục tiêu: người thuê tin được điều mình đọc. Đợt này làm trước vì mọi tính năng sau (giá, hợp đồng, ghép ở) đều cần dữ liệu "đã thuê thật" và chủ phòng có uy tín đo được.

## 1.1 Sổ xác minh "đã thuê" (`FR-TRUST-002`)

- **Bài toán:** `Review.rentalVerified` đang luôn `true` khi có hội thoại — nghĩa là "đã nhắn tin", không phải "đã thuê". Người thuê đọc đánh giá không biết ai thật sự ở đó.
- **Luồng chính:** người thuê gửi yêu cầu xác nhận → chủ phòng bấm xác nhận trong `/dashboard` → hệ thống ghi `StayVerification` mức 2 → huy hiệu hiện trên đánh giá và trang phòng. Mức 3 khi cả hai bên xác nhận.
- **Bảng/API thêm:** bảng `stay_verifications` (`roomId`, `renterId`, `landlordId`, `level` 1–3, `confirmedByLandlordAt`, `confirmedByRenterAt`, `revokedAt`); `POST /rooms/:id/stay-verification`, `PUT /stay-verifications/:id/confirm`, `GET /rooms/:id/stay-verifications`.
- **Mã BR phải cấp:** `BR-TRUST-001` (ba mức, nhãn phải ghi đúng mức), `BR-TRUST-002` (chỉ mức 2–3 được gắn "đã thuê"), `BR-TRUST-003` (thu hồi khi hai bên báo sai, có vết).
- **Màn:** `SCR-ROOM-07` khối "đã thuê" trên `/rooms/[id]`; `SCR-DASH-01` hàng chờ xác nhận trên `/dashboard`.
- **Cỡ:** M. **Phụ thuộc:** `LC-007` (đã chốt `BR-TRUST-001…003`), `BR-REVIEW-002` (`ENG-002` đã đồng bộ).

## 1.2 Uy tín chủ phòng (`FR-TRUST-003`)

- **Bài toán:** người thuê chỉ có `avgRating` của phòng. Một chủ có 10 tin, phản hồi chậm, hay đổi giá sau khi khách đến xem thì không bị phản ánh ở đâu.
- **Luồng chính:** job đêm tính điểm 0–100 cho mỗi chủ từ: tỷ lệ đánh giá đã xác thực, điểm trung bình, thời gian trả lời chat trung vị, tỷ lệ tin bị ẩn vì gian lận, số khiếu nại đã xử lý có lỗi. Lưu bảng điểm và **lý do từng thành phần**; không chỉ một con số.
- **Bảng/API thêm:** bảng `landlord_trust_scores` (`landlordId`, `score`, `components` JSONB, `computedAt`, `modelVersion`); `GET /users/:id/trust`, `GET /users/:id/trust/history`.
- **Mã BR phải cấp:** `BR-TRUST-004` (công thức và trọng số công khai trong tài liệu), `BR-TRUST-005` (không hạ điểm vì khiếu nại chưa có kết luận), `BR-TRUST-006` (điểm luôn kèm số mẫu và ngày tính).
- **Màn:** `SCR-USER-02` huy hiệu uy tín trên `/rooms/[id]` và `/profile` của chủ.
- **Cỡ:** M. **Phụ thuộc:** 1.1 (cần đánh giá đã xác thực), 1.3 (cần kết luận khiếu nại), `ADR-012`.

## 1.3 Khiếu nại và cam kết thời gian xử lý (`FR-TRUST-001`)

- **Bài toán:** hiện chỉ có `Report` với `status` chuỗi tự do, không ai biết ai xử lý, xử lý trong bao lâu, kết luận thế nào. Người thuê gửi báo cáo xong không thấy gì.
- **Luồng chính:** người dùng mở khiếu nại (khác báo cáo tin: có bằng chứng, có yêu cầu bồi thường/hoàn cọc) → hệ thống gán hạn 48 giờ → admin xử lý trong `/admin/complaints` → ghi kết luận và hành động → thông báo cả hai bên.
- **Bảng/API thêm:** bảng `disputes` (`roomId`, `openedBy`, `againstUserId`, `category`, `evidenceUrls`, `status`, `dueAt`, `resolvedBy`, `resolution`, `resolvedAt`), bảng `dispute_events` (nhật ký); `POST /disputes`, `GET /disputes/mine`, `GET /admin/disputes`, `PUT /admin/disputes/:id/resolve`.
- **Mã BR phải cấp:** `BR-TRUST-007` (SLA 48 giờ, quá hạn thì báo động nội bộ), `BR-TRUST-008` (kết luận bắt buộc có lý do và bằng chứng), `BR-TRUST-009` (không xóa khiếu nại; chỉ đóng).
- **Màn:** `SCR-ADMIN-06` hàng chờ khiếu nại + SLA trên `/admin/complaints`; `SCR-USER-03` mở và theo dõi khiếu nại trong `/profile`.
- **Cỡ:** L. **Phụ thuộc:** `LC-010` (đã chốt 90 ngày/24 tháng/12 tháng), `LC-011` (đã chốt `BR-ROOM-008`), `BR-ADMIN-005` (nhật ký kiểm duyệt — hiện chưa có).

## 1.4 Kiểm ảnh EXIF và ảnh trùng (`FR-UPLOAD-007`)

- **Bài toán:** luật chống tin giả hiện chỉ so `hash` ETag của Cloudinary. Ảnh chụp lại màn hình, ảnh tải từ tin khác rồi cắt lại, hoặc bộ ảnh dùng cho nhiều phòng đều lọt.
- **Luồng chính:** khi tải ảnh, đọc EXIF **trước** khi nén (hiện `transformation` làm mất EXIF) → lấy thời gian chụp, thiết bị, GPS nếu có → băm nội dung ảnh gốc (không phải ETag) → lưu vào `room_images` → `fraud` dùng thêm ba tín hiệu: ảnh không có EXIF, ảnh trùng băm với tin khác, ảnh chụp trước tin đăng quá xa.
- **Bảng/API thêm:** thêm cột `room_images.exifTakenAt`, `exifDevice`, `contentHash`, `exifMissing`; không có endpoint mới.
- **Mã BR phải cấp:** `BR-FRAUD-010` (ảnh thiếu EXIF bị trừ điểm nhẹ, không chặn), `BR-FRAUD-011` (băm nội dung, không dùng ETag), `BR-UPLOAD-001` (không lưu EXIF GPS công khai — chỉ dùng nội bộ).
- **Màn:** không màn mới; điểm hiện ở `SCR-ADMIN-03`.
- **Cỡ:** M. **Phụ thuộc:** `ENG-015` (thư viện đọc EXIF — phải hỏi trước khi thêm gói), `BR-FRAUD-006` (luật trọng số đang ngược, sửa cùng lúc).

## 1.5 Giới hạn số tin theo mức xác minh (`FR-ROOM-011`)

- **Bài toán:** `fake-listing.service.ts` chỉ **phạt điểm** khi một chủ đăng quá 5–10 tin/tuần, không chặn. Giao diện vẫn ghi "Đăng tin miễn phí" không giới hạn.
- **Luồng chính:** trước khi tạo tin, đếm số tin đang hiển thị của chủ → so với hạn mức theo mức xác minh (chưa xác minh 3, đã xác minh số điện thoại 10) → vượt thì trả `409` kèm hướng dẫn xác minh.
- **Bảng/API thêm:** không cần bảng mới; `GET /rooms/quota` trả `{ used, limit, verificationLevel }`; kiểm trong `RoomsService.create`.
- **Mã BR phải cấp:** `BR-ROOM-012` (hạn mức theo mức xác minh), sửa `BR-FRAUD-001` (phạt điểm chỉ còn là tín hiệu phụ).
- **Màn:** `SCR-ROOM-04` hiện "còn 3/10 tin" trong `/post`.
- **Cỡ:** S. **Phụ thuộc:** `LC-009` (đã chốt `BR-ROOM-012`), `ENG-001` (file 1.883 dòng phải tách trước khi thêm logic).

---

# Đợt 2 — Tiền

Mục tiêu: người thuê biết **tổng** phải trả mỗi tháng, không chỉ giá thuê; và biết giá đó đắt hay rẻ so với dữ liệu thật.

## 2.1 Tổng chi phí mỗi tháng (`FR-MONEY-001`)

- **Bài toán:** tin đăng ghi giá thuê, điện, nước rời rạc, không ghi internet, gửi xe, phí quản lý, rác. Người thuê phải tự cộng và hay bị sốc khi vào ở.
- **Luồng chính:** chủ phòng khai từng khoản có đơn vị → hệ thống tính tổng theo 3 mức dùng giả định (thấp/vừa/cao cho điện nước) → hiển thị khoảng tổng, không một con số giả chính xác → lưu công thức và mức dùng giả định để giải thích.
- **Bảng/API thêm:** bảng `room_cost_items` (`roomId`, `kind`, `amount`, `unit`, `note`), enum `CostKind` (`RENT`, `ELECTRICITY`, `WATER`, `INTERNET`, `PARKING`, `MANAGEMENT`, `GARBAGE`, `OTHER`); `GET /rooms/:id/cost-breakdown`.
- **Mã BR phải cấp:** đã có `BR-MONEY-001…005`; cấp thêm `BR-MONEY-007` (tổng luôn là khoảng, ghi rõ giả định), `BR-MONEY-008` (không cộng khoản một lần vào tổng tháng).
- **Màn:** `SCR-ROOM-08` khối tổng chi phí trên `/rooms/[id]`; mục khai khoản trong `SCR-ROOM-04`.
- **Cỡ:** M. **Phụ thuộc:** `ENG-004` (tiền đang đi qua `Number`, phải đổi sang chuỗi/`Decimal` trước khi cộng), `LC-006` (đã chốt `ADR-018`).

## 2.2 Huy hiệu giá hợp lý (`FR-PRICE-004`)

- **Bài toán:** `analytics` đã ước lượng giá và trả `low`/`fair`/`high`, nhưng kết quả chỉ hiện trong widget, không gắn vào tin, không có nhãn trách nhiệm.
- **Luồng chính:** khi xem tin, lấy ước lượng đã tính cho phòng → so với giá tin → gắn nhãn "thấp hơn/hợp lý/cao hơn vùng" kèm `n=` số mẫu và ngày tính → bấm vào xem phương pháp.
- **Bảng/API thêm:** bảng `price_estimates` (`roomId`, `estimatedPrice`, `minPrice`, `maxPrice`, `level`, `sampleSize`, `modelVersion`, `computedAt`) để không tính lại mỗi lần xem; job tính lại khi tin đổi hoặc 30 ngày.
- **Mã BR phải cấp:** `BR-PRICE-009` (nhãn phải kèm số mẫu, ngày, câu miễn trừ), `BR-PRICE-010` (không hiện nhãn khi < 5 mẫu).
- **Màn:** `SCR-ROOM-03` huy hiệu trên `/rooms/[id]`.
- **Cỡ:** S–M. **Phụ thuộc:** `LC-012` (đã chốt `BR-PRICE-009`), `BR-PRICE-004` (thiếu mẫu thì AI gần như tự do).

## 2.3 Cảnh báo giảm giá (`FR-MONEY-002`)

- **Bài toán:** người thuê đang tìm phòng phải mở lại trang mỗi ngày để xem chủ có hạ giá không. Không ai làm vậy.
- **Luồng chính:** lưu lịch sử giá mỗi khi tin đổi giá → người dùng bấm "theo dõi giá" một tin → khi giá giảm ≥ 5% tạo thông báo `PRICE_DROP` (tôn trọng `NotificationPreference.priceAlert`) → gửi sau 1 lần/ngày gộp.
- **Bảng/API thêm:** bảng `room_price_history` (`roomId`, `oldPrice`, `newPrice`, `changedAt`, `changedBy`), bảng `price_watches` (`userId`, `roomId`, `createdAt`); `POST /rooms/:id/watch-price`, `DELETE /rooms/:id/watch-price`; loại thông báo mới.
- **Mã BR phải cấp:** `BR-MONEY-009` (chỉ báo khi giảm, không báo khi tăng — tránh thúc ép), `BR-MONEY-010` (gộp tối đa 1 lần/ngày/người).
- **Màn:** nút theo dõi trên `SCR-ROOM-03`; danh sách trong `SCR-USER-01` (`/profile`).
- **Cỡ:** M. **Phụ thuộc:** 2.1 không bắt buộc; nhưng phải sửa lỗi "tùy chọn thông báo không được áp dụng" ở domain `notifications` trước.

## 2.4 Chuẩn điện nước theo quận (`FR-MONEY-003`)

- **Bài toán:** mỗi chủ thu điện 3.500–4.500 đ/kWh, nước 25.000–40.000 đ/m³, không ai biết mặt bằng chung. Người thuê bị thu cao mà không có căn cứ.
- **Luồng chính:** khi người thuê nhập số điện nước hằng tháng (đợt 3), ẩn danh hóa và gom theo quận → hiện "quận này trung vị 3.800 đ/kWh, n=126" → chủ phòng thấy mình cao hơn mặt bằng thì biết.
- **Bảng/API thêm:** bảng `utility_benchmarks` (`district`, `kind`, `median`, `p25`, `p75`, `sampleSize`, `period`); `GET /analytics/utility-benchmark?district=`.
- **Mã BR phải cấp:** `BR-MONEY-011` (chỉ công bố khi n ≥ 30, không công bố theo phòng), `BR-DATA-009` (dữ liệu điện nước đã ẩn danh, không truy ngược được hộ).
- **Màn:** `SCR-ROOM-08` dòng so sánh; `SCR-ANALYTICS-04` trang `/prices/[district]` (mới).
- **Cỡ:** M. **Phụ thuộc:** đợt 3 mục 3.3 (phải có dữ liệu nhập trước), `LC-010` (đã chốt).

## 2.5 Bảo vệ cọc (`FR-MONEY-006`) — hoãn theo `LC-008` / `ADR-019`

- **Trạng thái:** **Hoãn theo `LC-008` / [ADR-019](../architecture/decisions.md)** (nền tảng miễn phí giai đoạn đầu; không ví, không giữ cọc, không thanh toán trực tuyến). Khi mở lại sau này sẽ chỉ ghi nhận xác nhận hai bên, không giữ tiền.
- **Bài toán:** mất cọc là rủi ro lớn nhất của người thuê, nhưng giữ tiền người khác và cổng thanh toán đòi pháp lý riêng.
- **Bảng/API dự kiến (khi mở lại):** bảng `deposit_records` (`roomId`, `renterId`, `amount`, `method`, `evidenceUrls`, `confirmedByLandlord`, `confirmedByRenter`); `POST /lease/:id/deposit`, `PUT /deposits/:id/confirm`.
- **Mã BR dự kiến:** có sẵn `BR-LEASE-001…006`; thêm `BR-MONEY-012` (nền tảng không giữ, không chuyển tiền).
- **Màn:** `SCR-MONEY-02` trong `/lease/[contractId]`.
- **Cỡ:** S về code, **L về pháp lý**. **Phụ thuộc:** mở lại sau `LC-008`/`ADR-019` và pháp lý; hiện làm 1.3 (khiếu nại) là đủ.

---

# Đợt 3 — Vòng đời thuê

Mục tiêu: giữ người dùng sau khi họ đã thuê. Đợt này tạo dữ liệu độc quyền (điện nước, hợp đồng, sửa chữa) mà trang tin đăng thường không có.

## 3.1 Sinh hợp đồng thuê tiếng Việt (`FR-LEASE-001`)

- **Bài toán:** chủ phòng nhỏ tự soạn hợp đồng bằng giấy hoặc file Word sửa tay; thiếu điều khoản, sai số, mất bản. Người thuê không có bản lưu.
- **Luồng chính:** hai bên điền thông tin từ tin đăng (giá, cọc, kỳ hạn, người ở) → hệ thống sinh hợp đồng theo mẫu (có ô trống rõ ràng) → xuất PDF → hai bên tải và ký ngoài đời → đánh dấu "đã ký" kèm ảnh bản ký → **không sửa hợp đồng đã ký**, đổi thì phụ lục.
- **Bảng/API thêm:** bảng `lease_contracts` (`roomId`, `renterId`, `landlordId`, `startDate`, `endDate`, `monthlyRent`, `deposit`, `terms` JSONB, `status`, `signedAt`), bảng `lease_amendments`; `POST /lease`, `GET /lease/:id`, `GET /lease/:id/pdf`, `POST /lease/:id/sign`.
- **Mã BR phải cấp:** có `BR-LEASE-001…006`; thêm `BR-LEASE-007` (mẫu hợp đồng phải có câu "không thay thế tư vấn pháp lý"), `BR-LEASE-008` (số tiền trên hợp đồng lấy từ `Room`, không gõ tay lại).
- **Màn:** `SCR-MONEY-01` `/lease/[contractId]`; danh sách trong `SCR-DASH-01`.
- **Cỡ:** L. **Phụ thuộc:** `BR-MONEY-002` (chuỗi tiền), `LC-008` (đã chốt `ADR-019`: không thanh toán trực tuyến, chỉ tải PDF và ký ngoài đời), và ý kiến pháp lý về mẫu hợp đồng.

## 3.2 Biên bản nhận phòng (`FR-LEASE-002`)

- **Bài toán:** khi trả phòng, chủ nói "hỏng cái này" mà không có ảnh lúc nhận. Không có chứng từ thì `BR-LEASE-003` không thi hành được.
- **Luồng chính:** ngày nhận phòng, hai bên chụp ảnh từng phòng/thiết bị, ghi chỉ số điện nước đầu kỳ, ghi tình trạng → lưu thành biên bản có ảnh, hai bên xác nhận → dùng làm căn cứ duy nhất khi tất toán.
- **Bảng/API thêm:** bảng `move_in_reports`, bảng `move_in_items` (`area`, `condition`, `imageUrls`, `note`); `POST /lease/:id/move-in`, `PUT /move-in/:id/confirm`.
- **Mã BR phải cấp:** `BR-LEASE-005` đã có (biên bản là chứng từ bắt buộc); thêm `BR-LEASE-009` (không tính thiệt hại nếu thiếu ảnh đối chiếu).
- **Màn:** `SCR-MONEY-03` bước biên bản trong `/lease/[contractId]`.
- **Cỡ:** M. **Phụ thuộc:** 3.1, `FR-UPLOAD-…` (ảnh), `LC-010` (giữ ảnh bao lâu).

## 3.3 Ghi số điện nước hằng tháng (`FR-LEASE-003`)

- **Bài toán:** chủ ghi sổ tay, tính nhầm, người thuê không kiểm được. Đây cũng là nguồn dữ liệu cho 2.4.
- **Luồng chính:** mỗi tháng chủ nhập chỉ số mới → hệ thống tính tiêu thụ = mới − cũ, nhân đơn giá trong hợp đồng → ra hoá đơn nháp → người thuê xem và bấm "đã đối chiếu" → chủ xác nhận đã thu (không chuyển tiền qua nền tảng).
- **Bảng/API thêm:** bảng `meter_readings` (`leaseId`, `kind`, `period`, `previous`, `current`, `unitPrice`), bảng `utility_invoices`; `POST /lease/:id/meter-reading`, `GET /lease/:id/invoices`.
- **Mã BR phải cấp:** `BR-LEASE-010` (chỉ số mới ≥ chỉ số cũ; sai thì từ chối, không tự sửa), `BR-MONEY-006` (làm tròn HALF_UP), `BR-MONEY-004` (đơn vị hiện cạnh số).
- **Màn:** `SCR-MONEY-04` `/lease/[contractId]/meters`; nhập nhanh trên `SCR-DASH-01`.
- **Cỡ:** M. **Phụ thuộc:** 3.1, `ENG-004`, `BR-MONEY-004`.

## 3.4 Phiếu sửa chữa (`FR-LEASE-004`)

- **Bài toán:** người thuê nhắn chat "hỏng máy lạnh", chủ phòng trả lời qua loa, không ai nhớ. Không có hạn, không có lịch sử.
- **Luồng chính:** người thuê mở phiếu (mô tả, ảnh, mức độ) → chủ nhận và hẹn ngày → trạng thái `OPEN → ACKED → IN_PROGRESS → DONE` (hoặc `DISPUTED`) → quá hạn thì nhắc và ghi vào điểm uy tín.
- **Bảng/API thêm:** bảng `maintenance_tickets`, bảng `ticket_events`; `POST /lease/:id/tickets`, `PUT /tickets/:id/status`.
- **Mã BR phải cấp:** `BR-LEASE-011` (mỗi lần đổi trạng thái ghi ai, khi nào), `BR-LEASE-012` (hạn phản hồi 24 giờ với sự cố khẩn: điện, nước, khoá).
- **Màn:** `SCR-LEASE-01` `/lease/[contractId]/tickets`; `SCR-DASH-02` hàng chờ của chủ.
- **Cỡ:** M. **Phụ thuộc:** 3.1, 1.2 (điểm uy tín dùng số phiếu quá hạn).

## 3.5 Tất toán trả phòng (`FR-LEASE-005`)

- **Bài toán:** lúc trả phòng hai bên cãi nhau về cọc; không có bản tính nào cả hai đồng ý.
- **Luồng chính:** chủ lập bảng tất toán: cọc − điện nước còn nợ − thiệt hại (chỉ mục có trong biên bản 3.2) → hệ thống tính số trả lại → người thuê xem, đồng ý hoặc mở khiếu nại → chốt thì đóng hợp đồng, ẩn tin.
- **Bảng/API thêm:** bảng `lease_settlements` (`leaseId`, `depositHeld`, `unpaidUtilities`, `damages` JSONB, `refundAmount`, `status`); `POST /lease/:id/settlement`, `PUT /settlements/:id/confirm`.
- **Mã BR phải cấp:** `BR-LEASE-003` đã có (không vượt cọc, vượt phải có biên bản hai bên); thêm `BR-LEASE-013` (không đóng hợp đồng khi còn khiếu nại mở).
- **Màn:** `SCR-MONEY-05` `/lease/[contractId]/settlement`.
- **Cỡ:** M. **Phụ thuộc:** 3.2, 3.3, 1.3.

---

# Đợt 4 — Tìm phòng và AI

Mục tiêu: làm phần tìm kiếm thông minh hơn hẳn danh sách lọc, dùng dữ liệu đã có ở `analytics` và `recommendation`.

## 4.1 Ước lượng thời gian đi làm (`FR-SEARCH-001`)

- **Bài toán:** người thuê làm ở quận 1 nhưng tìm phòng theo giá, rồi phát hiện đi làm 50 phút.
- **Luồng chính:** người dùng nhập nơi làm (địa chỉ hoặc chọn trên bản đồ) → geocode → với mỗi phòng, ước lượng thời gian đi xe máy theo khoảng cách đường chim bay × hệ số đường vòng và tốc độ theo giờ → hiện "≈ 22 phút" kèm nhãn ước lượng.
- **Bảng/API thêm:** không bảng mới; `GET /rooms?workplaceLat=&workplaceLng=&maxCommute=`; `GET /analytics/commute?fromLat=&fromLng=&toLat=&toLng=`.
- **Mã BR phải cấp:** `BR-SEARCH-001` (luôn ghi là ước lượng, không phải giờ tàu/xe thật), `BR-SEARCH-002` (không gọi dịch vụ chỉ đường có phí theo `LC-003` / `ADR-010`).
- **Màn:** bộ lọc trên `SCR-ROOM-02`, hiện trên `SCR-ROOM-03`.
- **Cỡ:** M. **Phụ thuộc:** `LC-003` (đã chốt `ADR-010`), `FR-ANALYTICS-009` (geocode đã có).

## 4.2 Gần trường (`FR-SEARCH-002`)

- **Bài toán:** phụ huynh và sinh viên tìm theo trường, không theo quận. `neighborhood.service.ts` đã có POI trường học nhưng chỉ dùng để chấm điểm.
- **Luồng chính:** chọn trường từ danh sách (lấy từ Overpass, cache) → lọc phòng trong bán kính 1–3 km → sắp theo khoảng cách → hiện khoảng cách đi bộ ước lượng.
- **Bảng/API thêm:** bảng cache `poi_schools` (`name`, `lat`, `lng`, `address`, `fetchedAt`); `GET /analytics/schools?lat=&lng=`, thêm tham số `nearSchoolId` vào `GET /rooms`.
- **Mã BR phải cấp:** `BR-SEARCH-003` (danh sách trường lấy từ OpenStreetMap, ghi nguồn; không tự thêm trường).
- **Màn:** `SCR-ROOM-10` khối "gần trường" trên `/rooms` và `/rooms/[id]`.
- **Cỡ:** S–M. **Phụ thuộc:** `ADR-010` (Overpass), 4.1 (dùng lại geocode).

## 4.3 Ghép người ở ghép (`FR-REC-007`)

- **Bài toán:** sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là nguồn gian lận và tranh chấp lớn.
- **Luồng chính:** người dùng khai hồ sơ ở ghép (giới tính, giờ giấc, thú nuôi, hút thuốc, ngân sách, khu vực) → hệ thống gợi ý người có hồ sơ tương đồng **và** phòng còn chỗ → chỉ mở chat khi cả hai bấm "quan tâm"; không công khai hồ sơ.
- **Bảng/API thêm:** bảng `roommate_profiles` (`userId`, `gender`, `schedule`, `pets`, `smoking`, `budgetMin`, `budgetMax`, `districts`, `visible`); `GET /roommates/suggestions`, `POST /roommates/interest`.
- **Mã BR phải cấp:** `BR-REC-001` (không hiện hồ sơ cho người chưa đăng nhập), `BR-DATA-010` (giới tính/giờ giấc là dữ liệu nhạy cảm, chỉ dùng để ghép, không hiện công khai), `BR-REC-002` (không gợi ý người đã bị chặn/khoá).
- **Màn:** `SCR-REC-03` `/roommates`.
- **Cỡ:** L. **Phụ thuộc:** `LC-001` (đã chốt `ADR-011`), `LC-010` (đã chốt), và chính sách kiểm duyệt nội dung hồ sơ.

## 4.4 Lưu tìm kiếm và cảnh báo phòng mới (`FR-REC-008`)

- **Bài toán:** người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng bị người khác lấy trước.
- **Luồng chính:** lưu bộ lọc hiện tại → job chạy sau mỗi tin mới được duyệt → so khớp → gửi một thông báo gộp/ngày (tôn trọng `NotificationPreference.savedListing`) → bấm vào mở đúng bộ lọc.
- **Bảng/API thêm:** bảng `saved_searches` (`userId`, `filters` JSONB, `lastNotifiedAt`); `POST /saved-searches`, `GET /saved-searches`.
- **Mã BR phải cấp:** `BR-REC-003` (tối đa 1 thông báo/ngày/bộ lọc, gộp nhiều phòng), `BR-REC-004` (chỉ báo tin đã duyệt, không báo tin `PENDING`).
- **Màn:** nút "Lưu tìm kiếm" trên `SCR-ROOM-02`; danh sách trong `SCR-USER-01`.
- **Cỡ:** M. **Phụ thuộc:** lỗi tùy chọn thông báo (domain `notifications`), `ENG-003`.

## 4.5 So sánh 4 phòng (`FR-REC-009`)

- **Bài toán:** người thuê mở 8 tab, tự nhớ giá/diện tích/tiện nghi. Không có công cụ so.
- **Luồng chính:** bấm "so sánh" trên tối đa 4 phòng → bảng so theo giá, tổng chi phí (2.1), diện tích, khoảng cách, tiện nghi, điểm khu vực, đánh giá → đánh dấu ô tốt nhất → chia sẻ bằng link.
- **Bảng/API thêm:** không bảng mới; `GET /rooms/compare?ids=a,b,c,d` (chặn > 4); trạng thái chọn lưu ở `localStorage`.
- **Mã BR phải cấp:** `BR-REC-005` (không so phòng đã ẩn/xoá; báo rõ phòng nào không còn).
- **Màn:** `SCR-ROOM-09` `/compare`.
- **Cỡ:** S–M. **Phụ thuộc:** 2.1 (nếu muốn so tổng chi phí), 4.1.

## 4.6 Hỏi đáp trên đánh giá (`FR-REVIEW-011`)

- **Bài toán:** người đọc đánh giá còn thắc mắc ("cách âm thế nào?") nhưng không có chỗ hỏi; hỏi trong chat thì chỉ một người biết.
- **Luồng chính:** người đã đăng nhập hỏi dưới một đánh giá → người viết đánh giá hoặc chủ phòng trả lời → cả hai đều phải qua kiểm duyệt như đánh giá → hiện công khai.
- **Bảng/API thêm:** bảng `review_questions`, bảng `review_answers`; `POST /reviews/:id/questions`, `POST /questions/:id/answers`.
- **Mã BR phải cấp:** `BR-REVIEW-012` (câu trả lời không được chứa số điện thoại/giá mới — dẫn sang chat), `BR-REVIEW-013` (câu hỏi/đáp cũng qua `fraud`), `BR-ADMIN-007` (duyệt chung hàng với đánh giá).
- **Màn:** `SCR-ROOM-03` khối hỏi đáp dưới mỗi đánh giá.
- **Cỡ:** M. **Phụ thuộc:** `BR-REVIEW-005`, `ENG-001`.

## 4.7 AI soạn tin từ ảnh (`FR-ROOM-012`)

- **Bài toán:** chủ phòng lớn tuổi ngại gõ mô tả; tin đăng toàn "phòng đẹp giá rẻ" không có thông tin.
- **Luồng chính:** chủ tải ảnh → AI (Gemini vision) đọc ảnh và gợi ý **bản nháp**: loại phòng, diện tích ước lượng, tiện nghi thấy được → chủ sửa và xác nhận từng trường → **không tự đăng**, không tự điền giá.
- **Bảng/API thêm:** không bảng mới; `POST /rooms/draft-from-images` trả bản nháp + danh sách trường cần xác nhận.
- **Mã BR phải cấp:** `BR-ROOM-013` (mọi trường do AI điền phải có nhãn "gợi ý", chủ phòng xác nhận mới lưu), `BR-ROOM-014` (AI không được đoán giá, không được đoán địa chỉ), `BR-DATA-011` (ảnh gửi ra ngoài phải nói rõ trong chính sách).
- **Màn:** `SCR-ROOM-04` nút "Soạn từ ảnh" trong `/post`.
- **Cỡ:** M. **Phụ thuộc:** `LC-010`, `BR-DATA-005`, chi phí Gemini; phải chốt có gửi ảnh ra ngoài không.

---

# Thứ tự làm và điều kiện chặn

| Thứ tự | Việc | Mã | Chặn bởi |
|---|---|---|---|
| 0 | Test cho `reviews`, `fraud`, `price-estimator` | `ENG-003` | — (24 test đầu đã có) |
| 0 | Tách `rooms.service.ts` (`ENG-002`/`API-001`/`ENG-001` đã xong) | `ENG-001` | — (đã đóng) |
| 0 | Tiền sang chuỗi thập phân | `ENG-004` | `ENG-003` (`LC-006` đã chốt `ADR-018`) |
| 1 | Sổ xác minh đã thuê | `FR-TRUST-002` | `LC-007` đã chốt, `ENG-002` đã xong |
| 2 | Khiếu nại + SLA | `FR-TRUST-001` | `LC-010`/`LC-011` đã chốt, `BR-ADMIN-005` |
| 3 | Uy tín chủ phòng | `FR-TRUST-003` | 1, 2 |
| 4 | Giới hạn tin + EXIF | `FR-ROOM-011`, `FR-UPLOAD-007` | `LC-009` đã chốt, `ENG-001` |
| 5 | Tổng chi phí tháng | `FR-MONEY-001` | `ENG-004` |
| 6 | Huy hiệu giá + cảnh báo giảm giá | `FR-PRICE-004`, `FR-MONEY-002` | `LC-012` đã chốt (`BR-PRICE-009`) |
| 7 | Hợp đồng, biên bản, điện nước | `FR-LEASE-001…003` | ý kiến pháp lý |
| 8 | Sửa chữa, tất toán | `FR-LEASE-004…005` | 7 |
| 9 | Chuẩn điện nước quận | `FR-MONEY-003` | 7 |
| 10 | Đi làm, gần trường, so sánh | `FR-SEARCH-001/002`, `FR-REC-009` | `LC-003` đã chốt (`ADR-010`) |
| 11 | Lưu tìm kiếm | `FR-REC-008` | lỗi tùy chọn thông báo |
| 12 | Ghép ở ghép | `FR-REC-007` | `LC-001`/`LC-010` đã chốt |
| 13 | Hỏi đáp đánh giá | `FR-REVIEW-011` | `ENG-001` |
| 14 | AI soạn tin từ ảnh | `FR-ROOM-012` | `LC-010` đã chốt |
| — | Bảo vệ cọc | `FR-MONEY-006` | **Hoãn theo `LC-008` / `ADR-019`** |

## Những thứ cố ý không làm

- **Không tách microservice, không Kafka/outbox, không Redis bắt buộc** cho bất kỳ tính năng nào ở trên. Một PostgreSQL và một NestJS là đủ ([ADR-001](../architecture/decisions.md), `LC-004` đã chốt `ADR-017`).
- **Không thanh toán trực tuyến, không ví, không giữ cọc** (`LC-008` đã chốt `ADR-019`, hoãn `FR-MONEY-006`).
- **Không dùng AI để đặt giá, duyệt tin, hay quyết khiếu nại.** AI chỉ nháp, gợi ý, chấm điểm — người quyết.
- **Không thêm bảng mới khi chưa có test** cho luật đi kèm: bảng mới mà không có luật được kiểm thì chỉ là dữ liệu rác.

## Cách cấp mã khi bắt đầu một tính năng

1. Mã `FR-…` đã ghi ở trên: dùng đúng mã, không đổi. Nếu tính năng đổi phạm vi, sửa mục này và mục tương ứng trong domain, cùng commit.
2. Mã `BR-…` dự kiến: thêm dòng thật vào [business-rules.md](../business-rules.md), đúng nhóm, đúng số thứ tự tiếp theo.
3. Mã `SCR-…`: thêm vào [screen-map.md](../frontend/screen-map.md) mục 2 khi còn đề xuất, chuyển xuống mục 1 khi có màn thật.
4. Mã `AC-…`: thêm vào mục "Kiểm thử" của domain trước khi viết code (test viết trước).
5. Mã `ENG-`/`WEB-`: thêm dòng vào todo khu vực, đúng mẫu [update-rules.md](../progress/update-rules.md).
