# Miền: phân tích (analytics)

> **Tóm tắt:** Ba bộ phân tích đang chạy: ước lượng giá thuê bằng hồi quy tuyến tính (AI chỉ điều chỉnh trong ±30%), chấm chất lượng khu vực từ dữ liệu OpenStreetMap, và chỉ số mùa vụ 12 tháng. Đây là phần làm dự án khác các trang tin đăng thường.
> **Đọc khi:** Sửa `backend/src/analytics/`, đổi trọng số/ngưỡng của mô hình giá, hoặc gắn phân tích vào giao diện.
> **Không cần đọc nếu:** Chỉ sửa tin đăng hay đánh giá.

---

# 0. Thẻ module

```yaml
module: analytics
thu_muc: backend/src/analytics/
so_huu:
  - (không có bảng CSDL)   # chỉ đọc dữ liệu và tính; không lưu kết quả
khong_so_huu:
  - Room          # rooms — đọc để lấy mẫu giá
api:
  - GET /analytics/seasonal
  - GET /analytics/neighborhood
  - GET /analytics/price-estimate
  - GET /analytics/geocode
su_kien_ws: không có
man_hinh:
  - SCR-ANALYTICS-01: /rooms/[id]   # widget phân tích khu vực
  - SCR-ANALYTICS-02: /rooms/[id]   # widget chỉ số mùa vụ
phu_thuoc: []
```

---

# 1. Tổng quan

- **Bài toán:** người thuê không biết một mức giá là đắt hay rẻ, khu vực có tiện không, và nên thuê vào tháng nào. Chủ phòng cũng không biết giá mình đưa ra có hợp lý. Hai bên đều đang đoán.
- **Mục tiêu đo được:** chưa có số. Ứng viên: sai số tuyệt đối trung bình của giá ước lượng so với giá thật; tỷ lệ hồi quy chạy được (đủ ≥ 5 mẫu).
- **Phạm vi:** ước lượng giá, khoảng giá đề xuất, phân loại đắt/rẻ, phân tích khu vực, chỉ số mùa vụ, geocode địa chỉ.
- **Ngoài phạm vi:** ghi giá vào `Room.price` (**máy không được đặt giá** — `BR-PRICE-007`), phát hiện gian lận (`fraud`), gợi ý phòng (`recommendation`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-ANALYTICS-001` | Ước lượng giá bằng hồi quy tuyến tính (OLS) khi đủ mẫu | hiện có | `price-estimator.service.ts` dòng 69–80 |
| `FR-ANALYTICS-002` | Loại ngoại lệ bằng IQR | hiện có | `removeOutliers` dòng 367–391 |
| `FR-ANALYTICS-003` | Hệ số mặc định theo 6 loại phòng khi thiếu mẫu | hiện có | `DEFAULT_COEFFICIENTS` dòng 84–127 |
| `FR-ANALYTICS-004` | AI (Gemini) điều chỉnh giá trong ±30% | hiện có | dòng 144–202 |
| `FR-ANALYTICS-005` | Khoảng đề xuất ±15%, phân loại `low`/`fair`/`high` | hiện có | dòng 207–211 |
| `FR-ANALYTICS-006` | Chặn giá 500.000–50.000.000 đồng | hiện có | dòng 142, 205 |
| `FR-ANALYTICS-007` | Phân tích khu vực: tiện nghi, giao thông, an ninh, yên tĩnh, xếp hạng A–D | hiện có | `neighborhood.service.ts` |
| `FR-ANALYTICS-008` | Chỉ số mùa vụ 12 tháng + lời khuyên | hiện có | `seasonal.service.ts` |
| `FR-ANALYTICS-009` | Geocode địa chỉ hoặc link Google Maps | hiện có | `geocoding.service.ts` |
| `FR-ANALYTICS-010` | Cache kết quả AI trong bộ nhớ (TTL 24 giờ) | hiện có | `ai.service.ts` dòng 18–20 |
| `FR-ANALYTICS-011` | Xoay vòng nhiều API key Gemini khi gặp lỗi 429 | hiện có | `ai.service.ts` dòng 69–112 |
| `FR-PRICE-004` | Huy hiệu giá hợp lý gắn trên trang phòng | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 2 |
| `FR-SEARCH-001` | Ước lượng thời gian đi làm (dùng lại geocode + khoảng cách) | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 4 |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Giá ước lượng | `estimatedPrice` | Giá mô hình trả về sau chặn biên | `price-estimator.service.ts` |
| Khoảng đề xuất | `minPrice`, `maxPrice` | ±15% quanh giá ước lượng | dòng 208–209 |
| Mức giá | phân loại `low`/`fair`/`high` | So giá hiện tại với khoảng đề xuất | dòng 211+ |
| Mẫu huấn luyện | `trainingData` | Các phòng cùng quận/loại dùng để hồi quy | dòng 55–58 |
| Ngoại lệ | outlier | Giá ngoài `[Q1−1,5×IQR, Q3+1,5×IQR]` | `removeOutliers` |
| Điểm khu vực | `overall` | Trung bình có trọng số 4 tiêu chí | `neighborhood.service.ts` |
| Hạng khu vực | grade `A`–`D` | Xếp từ điểm tổng | `neighborhood.service.ts` |
| Chỉ số mùa vụ | seasonal index | Mức cầu theo tháng | `seasonal.service.ts` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** không có bảng. Toàn bộ là tính toán + cache bộ nhớ.
- **Không bao giờ sở hữu:** `Room.price` (chỉ đọc), dữ liệu POI (lấy từ Overpass mỗi lần).
- **Gọi trực tiếp:** không gọi module nào; tự gọi dịch vụ ngoài (Gemini, Overpass, Nominatim/Google).
- **Đường CSDL:** chỉ qua `PrismaService` để đọc mẫu giá ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Hồi quy tuyến tính, không dùng học máy phức tạp | [ADR-013](../../architecture/decisions.md) | Dữ liệu ít, cần giải thích được | Cần ≥ 5 mẫu mới chạy |
| AI chỉ điều chỉnh, không đặt giá | `BR-PRICE-003`, `BR-PRICE-007` | Máy không được tự quyết việc có tiền (N5) | Trần ±30% quanh OLS |
| Loại ngoại lệ IQR trước khi hồi quy | `BR-PRICE-002` | Vài tin giá rác làm lệch toàn bộ | Dưới 4 mẫu thì giữ hết |
| Cache AI 24 giờ | — | Tiết kiệm hạn mức Gemini | Kết quả có thể cũ trong ngày |
| Overpass/Nominatim thay Google Maps SDK | [ADR-010](../../architecture/decisions.md) | Không cần khoá, miễn phí | Phụ thuộc dịch vụ công cộng, có giới hạn tần suất |

---

# 5. Mô hình miền

Module không sở hữu bảng. Luồng dữ liệu:

```mermaid
erDiagram
    Room {
        string id PK
        string type
        decimal price
        int area
        int floor
        string address
    }
    Room ||..|| PriceEstimate : "sinh ra"
    PriceEstimate {
        float estimatedPrice
        float minPrice
        float maxPrice
        string level
        string source
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Room` | `rooms` | đọc mẫu giá | — | domain `rooms` |
| `PriceEstimate` | (không lưu) | kết quả tính | — | — |
| `NeighborhoodScore` | (không lưu) | kết quả tính | — | — |

---

# 6. Luồng nghiệp vụ

## 6.1 Ước lượng giá một phòng

```mermaid
sequenceDiagram
    autonumber
    actor L as Chủ phòng
    participant W as Next.js
    participant C as AnalyticsController
    participant E as PriceEstimatorService
    participant P as Prisma
    participant AI as AiService (Gemini)
    L->>W: nhập diện tích, tiện nghi, địa chỉ
    W->>C: GET /analytics/price-estimate?area=&address=…
    C->>E: estimate(...)
    E->>P: đọc phòng cùng quận và loại
    E->>E: removeOutliers (IQR), nếu >= 5 mẫu thì OLS
    alt đủ mẫu
        E->>E: dự đoán bằng hệ số OLS
    else thiếu mẫu
        E->>E: dùng hệ số mặc định theo loại
    end
    E->>AI: nhờ điều chỉnh (prompt kèm dữ liệu phòng)
    AI-->>E: adjustedPrice + nhận xét
    E->>E: giới hạn ±30%, chặn 500k–50tr, khoảng ±15%
    E-->>C: giá, khoảng, mức, nguồn, lý do
    C-->>W: JSON
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Đọc query, tự `parseFloat`/`parseInt` | **không có DTO** → không kiểm kiểu | `analytics.controller.ts` dòng 35–61 |
| 2 | Service | Lấy mẫu cùng quận + loại; thiếu quận thì lấy cùng loại toàn thành phố | — | `price-estimator` dòng 55–58 |
| 3 | Service | IQR loại ngoại lệ (dưới 4 mẫu giữ hết) | — | `removeOutliers` |
| 4 | Service | OLS nếu ≥ 5 mẫu, ngược lại hệ số mặc định | — | dòng 69–131 |
| 5 | Service | AI điều chỉnh; trọng số 50% (không mẫu quận), 30% (5–9 mẫu), 20% (≥ 10) | AI lỗi → giữ OLS | dòng 165–202 |
| 6 | Service | Chặn 500.000–50.000.000; khoảng ±15% | — | dòng 205–211 |

## 6.2 Phân tích khu vực

Gọi Overpass bán kính 1000 m. Chấm 4 tiêu chí rồi trung bình có trọng số: tiện nghi 35%, giao thông 30%, an ninh 25%, yên tĩnh 10%. Xếp hạng A–D. Có câu tóm tắt ưu/nhược.

## 6.3 Chỉ số mùa vụ

Lấy giá trung bình theo tháng từ DB, sinh dự đoán 12 tháng, chỉ ra tháng tốt nhất/xấu nhất để thuê và số tiền tiết kiệm được, kèm lời khuyên AI (tháng 8–9 nhập học cao nhất, tháng 2 Tết thấp nhất).

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) nhóm giá; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-PRICE-001` | Hồi quy chỉ chạy khi ≥ 5 mẫu cùng quận + loại | `price-estimator` dòng 70 | code, chưa test |
| `BR-PRICE-002` | Loại ngoại lệ IQR; dưới 4 mẫu giữ hết | `removeOutliers` | code, chưa test |
| `BR-PRICE-003` | AI điều chỉnh tối đa ±30%; trọng số 50/30/20% | dòng 167–184 | code |
| `BR-PRICE-004` | Thiếu mẫu vẫn phải có biên tin cậy; AI không được đặt giá tự do | dòng 190–198 | **lệch**: thiếu mẫu thì AI gần như tự do |
| `BR-PRICE-005` | Giá luôn trong 500.000–50.000.000 | dòng 142, 205 | code, chưa test |
| `BR-PRICE-006` | Khoảng ±15%; phân loại `low`/`fair`/`high` | dòng 208+ | code |
| `BR-PRICE-007` | Ước lượng chỉ để gợi ý, không ghi `Room.price` | toàn module chỉ đọc | code |
| `BR-PRICE-008` | KTX/ở ghép tính theo giường, diện tích chặn 15 m² | dòng 66–68 | code |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /analytics/seasonal?district=` | Chỉ số mùa vụ 12 tháng | không | `district` (tùy chọn) | 500 nếu DB lỗi | `components/analytics/seasonal-widget.tsx` |
| `GET /analytics/neighborhood?lat=&lng=` | Phân tích khu vực | không | `lat`, `lng` | 500 nếu Overpass lỗi | `components/analytics/neighborhood-widget.tsx` |
| `GET /analytics/price-estimate?area=&amenityCount=&floor=&address=` | Ước lượng giá | không | 11 query, **không DTO** | 400 khi thiếu `area`/`address` (do `parseFloat` ra `NaN`) | `lib/api/room.api.ts` hoặc gọi trực tiếp |
| `GET /analytics/geocode?address=` | Địa chỉ → tọa độ | không | `address` | 500 | `components/room/post-map-preview.tsx` |

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| khách chưa đăng nhập | gọi cả 4 endpoint | không guard | — |
| `RENTER` | như trên | — | — |
| `LANDLORD` | như trên | — | — |
| `ADMIN` | như trên | — | — |

Cả 4 endpoint công khai. Rủi ro: hạn mức gọi Gemini/Overpass bị đốt bởi người ngoài. Xem mục 13.

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| vị trí phòng (chính xác) | công khai | — | cân nhắc che khi chưa đăng nhập (`LC` ở pending) |

---

# 10. AI

Đây là module gửi dữ liệu ra ngoài nhiều nhất. Cần đọc kỹ khi làm chính sách dữ liệu.

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| `AiService.generateText` (Gemini `gemini-3-flash-preview`) | Điều chỉnh giá, lời khuyên khu vực/mùa vụ | thông tin phòng (diện tích, tiện nghi, địa chỉ, giá) → giá điều chỉnh + nhận xét | ±30% quanh OLS (`BR-PRICE-003`); cache 24 giờ; xoay key khi 429 | `ADR-013`, `ADR-015`, `BR-PRICE-003` |
| Overpass API (OpenStreetMap) | POI trong 1000 m | tọa độ → danh sách điểm tiện ích | không gửi dữ liệu người dùng | `ADR-010` |
| Nominatim | Geocode | địa chỉ → tọa độ | chỉ gửi địa chỉ; gắn `User-Agent` chuẩn | `ADR-010`, `ADR-015` |
| `AiService` khởi tạo | Toàn module | thiếu `GEMINI_API_KEY` → ném lỗi lúc khởi động | dừng hẳn, không chạy với giá trị mặc định | `BR-DATA-005` |

**Dữ liệu cá nhân đi ra ngoài:** địa chỉ phòng có thể là địa chỉ nhà người cho thuê — cần ghi rõ trong chính sách dữ liệu công khai theo `LC-010` đã chốt ở [pending/product.md](../../progress/pending/product.md).

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-ANALYTICS-01` | Widget phân tích khu vực | `/(main)/rooms/[id]` | mọi người | `neighborhood-widget.tsx` |
| `SCR-ANALYTICS-02` | Widget chỉ số mùa vụ | `/(main)/rooms/[id]` | mọi người | `seasonal-widget.tsx` |
| `SCR-ANALYTICS-03` | Ước lượng giá trong form đăng tin | `/(main)/post` | `LANDLORD` | gọi `price-estimate` |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | cache AI 24 giờ; Overpass gọi mỗi lần xem | chưa đo | `ai.service.ts` |
| Phụ thuộc ngoài | Gemini, Overpass, Nominatim đều là điểm chết đơn | — | `ADR-015` |
| Hạn mức | nhiều key + xoay vòng khi 429 | — | `ai.service.ts` |
| Độ chính xác | OLS cần ≥ 5 mẫu; dưới ngưỡng là hệ số kinh nghiệm | chưa đo sai số | `BR-PRICE-001` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `BR-PRICE-004` | Thiếu mẫu thì AI gần như đặt giá tự do (chỉ chặn 500k–50tr) | giá gợi ý có thể sai xa | ép biên tin cậy rộng hơn hoặc hạ độ tin cậy hiển thị |
| `ENG-004` | Controller tự `parseFloat`/`parseInt`, không DTO | `area` rỗng → `NaN` lọt vào mô hình | DTO `class-validator` |
| — | Không có DTO cho `price-estimate` | không kiểm được tham số | như trên |
| — | 4 endpoint công khai, không giới hạn tần suất | đốt hạn mức Gemini | rate limit + cache theo tham số |
| — | Phân vị Q1/Q3 lấy theo `floor(n*0.25)` trên mảng đã sắp | không phải nội suy chuẩn; sai lệch nhẹ | ghi rõ hoặc dùng nội suy |
| — | Kết quả không lưu; mỗi lần xem tính lại | tốn CPU + gọi ngoài | lưu `PriceEstimate` theo phòng + phiên bản mô hình |
| `ENG-003` | Không có test | không ai biết đổi trọng số có làm hỏng | test bảng các ca biên |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-ANALYTICS-001` | 4 mẫu → không chạy OLS, dùng hệ số mặc định | đơn vị | `price-estimator.service.spec.ts` |
| `AC-ANALYTICS-002` | 5 mẫu có một giá cực lớn → IQR loại đúng mẫu đó | đơn vị | `price-estimator.service.spec.ts` |
| `AC-ANALYTICS-003` | AI trả giá lệch 80% → bị kẹp về ±30% | đơn vị | `price-estimator.service.spec.ts` |
| `AC-ANALYTICS-004` | Giá ước lượng luôn trong 500.000–50.000.000 | thuộc tính | `price-estimator.service.spec.ts` |
| `AC-ANALYTICS-005` | Giá hiện tại thấp hơn `minPrice` 15% → `low` | đơn vị | `price-estimator.service.spec.ts` |
| `AC-ANALYTICS-006` | Gemini lỗi 429 → xoay key, không ném lỗi ra người dùng | đơn vị | chưa |
| `AC-ANALYTICS-007` | Overpass lỗi → trả lỗi rõ, không treo | tích hợp | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-ANALYTICS-001…006` | `BR-PRICE-001…008` | `AC-ANALYTICS-001…005` | `ADR-013` | `BR-PRICE-004`, `ENG-004` |
| `FR-ANALYTICS-007` | — | — | `ADR-010` | rate limit |
| `FR-ANALYTICS-008` | — | — | — | — |
| `FR-ANALYTICS-009` | — | `AC-ANALYTICS-007` | `ADR-010` | — |
| `FR-ANALYTICS-010`, `FR-ANALYTICS-011` | `BR-DATA-005` | `AC-ANALYTICS-006` | `ADR-015` | — |
