# Miền: đánh giá phòng (reviews)

> **Tóm tắt:** Đánh giá có điều kiện: chỉ người đã nhắn tin với chủ phòng mới được đánh giá, mỗi người một đánh giá mỗi phòng, mọi đánh giá qua bộ lọc gian lận trước khi lưu, điểm trung bình tính lại sau mỗi thay đổi.
> **Đọc khi:** Sửa `backend/src/reviews/`, đổi điều kiện đánh giá, đổi cách tính điểm trung bình, hoặc làm màn viết/sửa đánh giá.
> **Không cần đọc nếu:** Chỉ sửa tìm kiếm phòng hay chat.

---

# 0. Thẻ module

```yaml
module: reviews
thu_muc: backend/src/reviews/
so_huu:
  - Review
khong_so_huu:
  - Room           # rooms — module chỉ cập nhật avgRating, reviewCount
  - Conversation   # chat — dùng làm điều kiện
  - Notification   # notifications
api:
  - GET /rooms/:roomId/reviews
  - GET /rooms/:roomId/reviews/eligibility
  - POST /rooms/:roomId/reviews
  - PUT /rooms/:roomId/reviews/:id
  - DELETE /rooms/:roomId/reviews/:id
su_kien_ws: không có
man_hinh:
  - SCR-REVIEW-01: /rooms/[id]
  - SCR-REVIEW-02: /rooms/[id]
  - SCR-REVIEW-03: /rooms/[id]
  - SCR-REVIEW-04: /admin/reviews
phu_thuoc:
  - fraud
  - analytics
  - notifications
  - chat
```

---

# 1. Tổng quan

- **Bài toán:** lý do tồn tại của sản phẩm. Các nền tảng cũ chỉ có tin đăng; ở đây đánh giá là trung tâm, nên phải chống được đánh giá ảo, đánh giá tự thân và cửa hàng đánh giá rác.
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ đánh giá bị gắn cờ, tỷ lệ đánh giá đã xác thực trên tổng đánh giá gửi.
- **Phạm vi:** điều kiện đánh giá, tạo/sửa/xóa, danh sách và điểm trung bình 5 hạng mục, lọc gian lận, phân tích sắc thái bằng AI.
- **Ngoài phạm vi:** thuật toán chấm gian lận (`fraud`), quyết định duyệt cuối (`admin`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-REVIEW-001` | Kiểm điều kiện đánh giá | hiện có | `reviews.service.ts` `checkReviewEligibility` |
| `FR-REVIEW-002` | Tạo đánh giá kèm IP | hiện có | `reviews.service.ts` `create` |
| `FR-REVIEW-003` | Lọc gian lận trước khi lưu (`approve`/`flag`/`reject`) | hiện có | `create` dòng 147–195 |
| `FR-REVIEW-004` | Thu hồi xác thực đánh giá cùng IP khi có dấu hiệu gian lận | hiện có | dòng 156–190 |
| `FR-REVIEW-005` | Tính lại điểm trung bình và `reviewCount` | hiện có | `updateRoomRating` |
| `FR-REVIEW-006` | Danh sách đánh giá kèm điểm trung bình 5 hạng mục | hiện có | `findByRoom` |
| `FR-REVIEW-007` | Sửa đánh giá của mình, chạy lại lọc | hiện có | `update` |
| `FR-REVIEW-008` | Xóa đánh giá | hiện có | `remove` |
| `FR-REVIEW-009` | Phân tích sắc thái bằng AI | hiện có | `analyzeSentiment` |
| `FR-REVIEW-010` | Thông báo cho chủ phòng khi có đánh giá mới | hiện có | `create` dòng 229–238 |
| `FR-AI-001` | Tóm tắt đánh giá bằng AI | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 4 |
| `FR-TRUST-002` | Sổ xác minh đã thuê thật | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 1 |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Đánh giá | `Review` | Một người đánh giá một phòng | `schema.prisma` |
| Điểm tổng | `Review.rating` (1–5) | Số nguyên | `schema.prisma` |
| Hạng mục | `cleanRating`, `securityRating`, `locationRating`, `landlordRating` | Mỗi hạng mục 1–5 | `schema.prisma` |
| Đã xác thực | `Review.isVerified` | Được hiển thị công khai; do bộ lọc gian lận đặt | `schema.prisma` |
| Đã thuê thật | `Review.rentalVerified` | Hiện luôn `true` khi đã có hội thoại — **chưa phải** xác minh đã thuê | `reviews.service.ts` dòng 219 |
| Điều kiện đánh giá | `checkReviewEligibility` | Đủ điều kiện kèm lý do | `reviews.service.ts` |
| Sắc thái | `Review.sentiment` | `positive`/`negative`/`neutral` do AI gán | `reviews.service.ts` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `Review`.
- **Không bao giờ sở hữu:** `Conversation` (chỉ đọc để kiểm điều kiện), `Notification` (gọi service).
- **Gọi trực tiếp:** `fraud` (`FakeReviewService.analyze`), `analytics` (`AiService.generateText`), `notifications` (`create`), `chat` (đọc `Conversation`).
- **Đường CSDL:** chỉ qua `PrismaService` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Điều kiện: đã có hội thoại với chủ phòng | `BR-REVIEW-003` | Chặn người chưa từng liên hệ đánh giá bừa | `create`, `checkReviewEligibility` |
| Chủ phòng không tự đánh giá | `BR-REVIEW-001` | Chống tự thổi sao | `create` trả 403 |
| Một người một đánh giá mỗi phòng | `BR-REVIEW-002` | Chống nhồi điểm | service + `@@unique([roomId, reviewerId])` |
| Lọc gian lận trước khi lưu | [ADR-012](../../architecture/decisions.md) | Không để rác vào database | `create` dòng 147–195 |
| `flag` vẫn lưu nhưng ẩn | `BR-FRAUD-003` | Người viết thấy "đang kiểm duyệt", admin quyết sau | `isVerified = false` |

---

# 5. Mô hình miền

```mermaid
erDiagram
    Room ||--o{ Review : "nhận đánh giá"
    User ||--o{ Review : "viết"
    Review {
        string id PK
        string roomId FK
        string reviewerId FK
        int rating
        int cleanRating
        int securityRating
        int locationRating
        int landlordRating
        string comment
        string sentiment
        bool isVerified
        bool rentalVerified
        string ipAddress
    }
    Room {
        string id PK
        float avgRating
        int reviewCount
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Review` | `reviews` | ghi, gốc tập hợp | `isVerified` đúng/sai | [data-model.md](../../architecture/data-model.md) mục 2 |
| `Room` | `rooms` | chỉ cập nhật `avgRating`, `reviewCount` | — | domain `rooms` |

---

# 6. Luồng nghiệp vụ

## 6.1 Viết đánh giá

```mermaid
sequenceDiagram
    autonumber
    actor U as Người thuê
    participant W as Next.js /rooms/[id]
    participant C as ReviewsController
    participant S as ReviewsService
    participant F as FakeReviewService
    participant P as Prisma
    participant D as PostgreSQL
    U->>W: bấm Viết đánh giá
    W->>C: GET /rooms/:id/reviews/eligibility
    C->>S: checkReviewEligibility()
    S->>P: đọc phòng, review cũ, hội thoại
    S-->>W: eligible + lý do
    U->>W: gửi điểm và nhận xét
    W->>C: POST /rooms/:id/reviews
    C->>S: create(roomId, userId, dto, ip)
    S->>S: kiểm chủ phòng, trùng, hội thoại
    S->>F: analyze(reviewer, room, sao, chữ, ip)
    alt điểm >= 80
        F-->>S: reject
        S->>P: gỡ isVerified review cùng IP 24 giờ
        S-->>U: 400 không hợp lệ
    else 60..79 hoặc < 60
        F-->>S: flag / approve
        S->>P: INSERT review (isVerified = approve)
        S->>P: tính lại avgRating, reviewCount
        S-->>U: review + fraudScore
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Service | Kiểm phòng tồn tại, không phải chủ, chưa đánh giá, có hội thoại | 404, 403, 400 | `reviews.service.ts` dòng 119–145 |
| 2 | Service | Chạy bộ lọc gian lận | — | dòng 147–154 |
| 3 | Service | `reject`: gỡ xác thực review cùng IP 24 giờ, tính lại điểm các phòng bị ảnh hưởng | đổi nhiều dòng | dòng 156–195 |
| 4 | Service | Lưu review, `isVerified` theo hành động, `rentalVerified = true` | — | dòng 208–225 |
| 5 | Service | Tính lại điểm, báo chủ phòng, chạy AI sắc thái không chờ | AI lỗi không chặn | dòng 227–241 |

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) mục đánh giá; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-REVIEW-001` | Chủ phòng không đánh giá phòng mình | `reviews.service.ts` `create` | code, chưa test |
| `BR-REVIEW-002` | Một người một đánh giá mỗi phòng | `create` + `@@unique` | máy: ràng buộc CSDL |
| `BR-REVIEW-003` | Chỉ người đã có hội thoại mới đánh giá | `create`, `checkReviewEligibility` | code, chưa test |
| `BR-REVIEW-004` | Điểm 1–5 cho điểm tổng và 4 hạng mục | `dto/review.dto.ts` | code |
| `BR-REVIEW-005` | Chỉ `isVerified` hiện công khai và vào `avgRating` | `findByRoom` lọc | code |
| `BR-REVIEW-006` | `avgRating`, `reviewCount` tính lại sau mỗi thay đổi | `updateRoomRating` | code, chưa test |
| `BR-REVIEW-007` | Người viết hoặc admin được xóa | `remove` | code |
| `BR-REVIEW-008` | `reject` thì không lưu; cùng IP thì gỡ xác thực cũ | `create` dòng 156–195 | code; xem `LC-007` đã chốt xác minh đã thuê 3 mức |
| `BR-REVIEW-009` | Đã đăng là chứng từ, không cho sửa nội dung | `update` hiện **cho sửa** | lệch: chưa thi hành |
| `BR-REVIEW-010` | `approve` báo chủ phòng, `flag` báo người viết | `create` | code |
| `BR-REVIEW-011` | AI sắc thái là việc phụ, lỗi không làm hỏng tạo đánh giá | `.catch(console.error)` | code |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /rooms/:roomId/reviews` | Danh sách + điểm trung bình | không | `page`, `limit` | 404 | `lib/api/review.api.ts` |
| `GET /rooms/:roomId/reviews/eligibility` | Kiểm điều kiện | `JwtGuard` | — | 401, 404 | `review.api.ts` |
| `POST /rooms/:roomId/reviews` | Tạo đánh giá | `JwtGuard` | `CreateReviewDto` | 400, 403, 404 | `review.api.ts` |
| `PUT /rooms/:roomId/reviews/:id` | Sửa đánh giá | `JwtGuard` | `UpdateReviewDto` | 403, 404 | `review.api.ts` |
| `DELETE /rooms/:roomId/reviews/:id` | Xóa đánh giá | `JwtGuard` | — | 403, 404 | `review.api.ts` |

Phản hồi danh sách: `{ data, avgScores, meta: { total, page, limit, totalPage } }`.

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Đọc, viết đánh giá (nếu có hội thoại), sửa/xóa của mình | `reviews.service.ts` | không đánh giá phòng mình |
| `LANDLORD` | Viết đánh giá phòng khác; không đánh giá phòng mình | `create` | không tự duyệt |
| `ADMIN` | Xóa bất kỳ, đổi `isVerified` | `admin.service.ts` `changeReviewStatus` | không sửa nội dung |

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `review.ipAddress` | không ai qua API | mọi người | `BR-DATA-001`, `BR-DATA-002` |
| `reviewer.phone` | không hiện trong danh sách | mọi người | `BR-DATA-004` |

---

# 10. AI

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| `AiService.generateText` (Gemini) | Gán `sentiment` | nhận xét → 1 từ + JSON | không ảnh hưởng hiển thị; lỗi bị bỏ qua | `BR-REVIEW-011` |
| `FakeReviewService` | Chặn `reject`, ẩn `flag` | 8 luật điểm → điểm, hành động | điểm ≤ 100; `reject` ≥ 80 | `BR-FRAUD-001…004`, `ADR-012` |

Nội dung nhận xét của người dùng được gửi tới Gemini — cần ghi vào chính sách dữ liệu (`BR-DATA-008`), theo `LC-010` đã chốt ở [pending/product.md](../../progress/pending/product.md).

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-REVIEW-01` | Danh sách đánh giá trong trang phòng | `/(main)/rooms/[id]` | mọi người | `review.api.ts` |
| `SCR-REVIEW-02` | Hộp thoại viết đánh giá | `/(main)/rooms/[id]` | `RENTER` | `review.api.ts` |
| `SCR-REVIEW-03` | Hộp thoại sửa đánh giá | `/(main)/rooms/[id]` | người viết | `review.api.ts` |
| `SCR-REVIEW-04` | Duyệt đánh giá | `/(admin)/admin/reviews` | `ADMIN` | `lib/api/admin.api.ts` |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | phân trang 10 | — | `findByRoom` |
| Chống trùng | bắt buộc ở mức CSDL | migration `20260911000000` | `@@unique` |
| Bảo mật | IP chỉ dùng chống gian lận, không trả API | review | `BR-DATA-002` |
| AI | không chặn phản hồi | chạy bất đồng bộ | `create` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `LC-007` (đã chốt) | `rentalVerified` luôn `true` khi có hội thoại | tên trường nói dối về việc đã thuê | triển khai mô hình 3 mức ở `FR-TRUST-002` (`BR-TRUST-001…003`) |
| `LC-007`, `LC-010` (đã chốt) | Thu hồi theo IP 24 giờ có thể gỡ đánh giá thật của người khác (WiFi chung, mạng di động) | mất đánh giá thật; cần job xóa IP sau 90 ngày | giới hạn theo người/tài khoản, xóa IP sau 90 ngày (`BR-DATA-002`) |
| `ENG-003` | Không có test | — | test theo mục 14 |
| — | `sentiment` là `String?` tự do | giá trị sai chính tả | đổi sang enum |
| — | `analyzeSentiment` bỏ lỗi bằng `.catch(console.error)` | lỗi AI im lặng | log có cấu trúc |
| — | `avgRating`/`reviewCount` lưu sẵn | luồng ghi nào quên gọi thì sai vĩnh viễn | test đồng thời |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-REVIEW-001` | Chủ phòng đánh giá phòng mình → 403 | đơn vị | `reviews.service.spec.ts` |
| `AC-REVIEW-002` | Người chưa có hội thoại đánh giá → 403 | đơn vị | `reviews.service.spec.ts` |
| `AC-REVIEW-003` | Gửi đồng thời hai đánh giá cùng người/phòng → chỉ một thành công | tích hợp | chưa |
| `AC-REVIEW-004` | `avgRating` khớp trung bình của review `isVerified` | đơn vị | `reviews.service.spec.ts` |
| `AC-REVIEW-005` | Điểm 80 → tin bị `reject`, không lưu review | đơn vị | `reviews.service.spec.ts` |
| `AC-REVIEW-006` | AI sắc thái lỗi → review vẫn lưu | đơn vị | `reviews.service.spec.ts` |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-REVIEW-001`, `FR-REVIEW-002` | `BR-REVIEW-001…004` | `AC-REVIEW-001…003` | — | — |
| `FR-REVIEW-003`, `FR-REVIEW-004` | `BR-REVIEW-008`, `BR-FRAUD-001…004` | `AC-REVIEW-005` | `ADR-012` | `LC-007` (đã chốt) |
| `FR-REVIEW-005`, `FR-REVIEW-006` | `BR-REVIEW-005`, `BR-REVIEW-006` | `AC-REVIEW-004` | — | — |
| `FR-REVIEW-007`, `FR-REVIEW-008` | `BR-REVIEW-007`, `BR-REVIEW-009` | — | — | `LC-011` (đã chốt `BR-ROOM-008`) |
| `FR-REVIEW-009` | `BR-REVIEW-011` | `AC-REVIEW-006` | — | — |
| `FR-REVIEW-010` | `BR-REVIEW-010` | — | — | — |
