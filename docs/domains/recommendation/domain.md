# Miền: gợi ý phòng (recommendation)

> **Tóm tắt:** Gợi ý phòng theo sở thích đã học từ phòng người dùng đã lưu và đã đánh giá cao, bằng cosine similarity có trọng số (giá 3, diện tích 2, tiện nghi 1). Chưa có lịch sử thì trả phòng nổi bật.
> **Đọc khi:** Sửa `backend/src/recommendation/`, đổi trọng số gợi ý, hoặc gắn khối gợi ý vào giao diện.
> **Không cần đọc nếu:** Chỉ sửa tìm kiếm có bộ lọc (đọc domain `rooms`).

---

# 0. Thẻ module

```yaml
module: recommendation
thu_muc: backend/src/recommendation/
so_huu:
  - (không có bảng CSDL)   # chỉ đọc dữ liệu và tính
khong_so_huu:
  - Room          # rooms
  - SavedRoom     # users lưu; module đọc
  - Review        # reviews; module đọc
api:
  - GET /recommendations
  - GET /recommendations/popular
su_kien_ws: không có
man_hinh:
  - SCR-REC-01: /                 # khối gợi ý trên trang chủ
  - SCR-REC-02: /rooms/[id]       # phòng tương tự
phu_thuoc:
  - auth
```

---

# 1. Tổng quan

- **Bài toán:** người thuê mở trang chủ không biết bắt đầu từ đâu; danh sách hàng trăm phòng như nhau. Gợi ý theo hành vi đã có giúp họ thấy phòng phù hợp mà không phải lọc thủ công.
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ bấm vào phòng gợi ý; tỷ lệ lưu phòng đến từ khối gợi ý.
- **Phạm vi:** xây hồ sơ sở thích từ phòng đã lưu + đánh giá ≥ 4 sao, chấm điểm ứng viên, giải thích lý do, fallback phòng nổi bật.
- **Ngoài phạm vi:** tìm kiếm có bộ lọc (`rooms`), phân tích khu vực/giá (`analytics`), xếp hạng theo gian lận (`fraud` chỉ ẩn tin `HIDDEN`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-REC-001` | Xây hồ sơ người dùng từ phòng đã lưu và đánh giá ≥ 4 sao | hiện có | `recommendation.service.ts` `getLikedRooms`, `buildUserProfile` |
| `FR-REC-002` | Chấm điểm ứng viên bằng cosine similarity có trọng số | hiện có | `cosineSimilarity` dòng 121–166 |
| `FR-REC-003` | Trả lý do gợi ý dạng câu tiếng Việt | hiện có | `buildReason` dòng 169–196 |
| `FR-REC-004` | Fallback phòng nổi bật khi chưa có lịch sử (cold start) | hiện có | `getPopularRooms` dòng 199–220 |
| `FR-REC-005` | Loại phòng đã quan tâm và phòng của chính người dùng khỏi ứng viên | hiện có | `getRecommendations` dòng 34–47 |
| `FR-REC-006` | Trả điểm khớp 0–100 cho giao diện | hiện có | dòng 65 `Math.round(s.score * 100)` |
| `FR-REC-007` | Ghép người ở ghép theo sở thích | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 4 |
| `FR-REC-008` | Lưu tìm kiếm và cảnh báo phòng mới khớp | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 4 |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Phòng đã quan tâm | `likedRooms` | Phòng đã lưu hoặc đã đánh giá ≥ 4 sao (đã xác thực) | `getLikedRooms` |
| Hồ sơ sở thích | `UserProfile` | Giá TB, diện tích TB, tần suất tiện nghi | `buildUserProfile` |
| Điểm khớp | `matchScore` | Cosine similarity × 100, số nguyên | `getRecommendations` |
| Lý do gợi ý | `matchReason` | Câu giải thích cho người dùng | `buildReason` |
| Cold start | `type: 'popular'` | Người dùng chưa có lịch sử | `getPopularRooms` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** không có bảng; tính tại chỗ.
- **Không bao giờ sở hữu:** `SavedRoom`, `Review`, `Room` (chỉ đọc).
- **Gọi trực tiếp:** không gọi module nào; đọc bảng của `rooms`, `users`, `reviews`.
- **Đường CSDL:** chỉ qua `PrismaService` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Cosine similarity có trọng số, không học máy | — | Dữ liệu ít, giải thích được, chạy nhanh | Trọng số cố định trong code |
| `WEIGHT_PRICE = 3`, `WEIGHT_AREA = 2`, `WEIGHT_AMENITY = 1` | — | Giá quan trọng nhất với người thuê | Giá chi phối điểm khớp |
| Cold start trả phòng nổi bật theo `avgRating`, `viewCount` | — | Người mới vẫn thấy nội dung | Không cá nhân hoá |
| Chỉ ứng viên `AVAILABLE`, không phải phòng của mình | `BR-ROOM-006` | Không gợi ý phòng đã cho thuê hoặc của chính mình | Lọc trong truy vấn |
| Tối đa 100 ứng viên trước khi chấm | — | Giới hạn chi phí tính | Bỏ sót phòng chất lượng thấp hơn trong 100 |

---

# 5. Mô hình miền

Module không sở hữu bảng; nó dựng vector từ dữ liệu đọc.

```mermaid
erDiagram
    User ||--o{ SavedRoom : "lưu"
    User ||--o{ Review : "viết"
    Room ||--o{ SavedRoom : "được lưu"
    Room ||--o{ Review : "nhận"
    Room {
        decimal price
        int area
        float avgRating
        string status
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `SavedRoom` | `saved_rooms` | đọc (tín hiệu thích) | — | domain `users` |
| `Review` | `reviews` | đọc (tín hiệu thích khi ≥ 4 sao, đã xác thực) | — | domain `reviews` |
| `Room` | `rooms` | đọc ứng viên + đặc trưng | chỉ `AVAILABLE` | domain `rooms` |

---

# 6. Luồng nghiệp vụ

## 6.1 Gợi ý phòng cho người đã đăng nhập

```mermaid
sequenceDiagram
    autonumber
    actor U as Người thuê
    participant W as Next.js /
    participant C as RecommendationController
    participant S as RecommendationService
    participant P as Prisma
    participant D as PostgreSQL
    U->>W: mở trang chủ
    W->>C: GET /recommendations
    C->>S: getRecommendations(userId)
    S->>P: savedRoom + review >= 4 sao của user
    alt chưa có phòng quan tâm
        S->>P: phòng AVAILABLE nổi bật (avgRating, viewCount)
        S-->>W: type popular
    else có lịch sử
        S->>S: buildUserProfile
        S->>P: tối đa 100 phòng AVAILABLE, không phải của user
        S->>S: cosine similarity + buildReason
        S-->>W: type personalized, matchScore, matchReason
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Lấy `req.user.id` | 401 nếu không token | `recommendation.controller.ts` |
| 2 | Service | Đọc tín hiệu thích (lưu + đánh giá cao) | — | `getLikedRooms` dòng 72–94 |
| 3 | Service | Không có tín hiệu → phòng nổi bật | — | dòng 25–28 |
| 4 | Service | Dựng hồ sơ, lọc ứng viên, chấm điểm, sắp xếp | — | dòng 31–58 |
| 5 | Service | Trả `matchScore` (0–100) và `matchReason` | — | dòng 60–68 |

---

# 7. Quy tắc nghiệp vụ

`business-rules.md` chưa có nhóm `BR-REC`. Hành vi đang chạy:

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-ROOM-006` | Chỉ gợi ý phòng `AVAILABLE` | `getRecommendations` lọc `status: 'AVAILABLE'` | code |
| chưa có mã | Không gợi ý phòng của chính người dùng | `ownerId: { not: userId }` | code |
| chưa có mã | Không gợi ý lại phòng đã quan tâm | `id: { notIn: likedRooms }` | code |
| chưa có mã | Chỉ dùng đánh giá đã xác thực làm tín hiệu | `isVerified: true`, `rating >= 4` | code |

Đề xuất: gợi ý phải loại phòng đang `PENDING`/`HIDDEN` — hiện chỉ lọc `AVAILABLE` nên đã đúng, nhưng nếu sau này thêm trạng thái mới thì phải nhớ.

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /recommendations` | Gợi ý cá nhân (hoặc nổi bật nếu cold start) | `JwtGuard` | — | 401 | `lib/api/room.api.ts` |
| `GET /recommendations/popular` | Phòng nổi bật | không | — | — | `room.api.ts` |

Phản hồi: `{ type: 'personalized' | 'popular', basedOn, rooms[] }`, mỗi phòng có `matchScore`, `matchReason`.

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| khách chưa đăng nhập | chỉ `GET /recommendations/popular` | route công khai | không có gợi ý cá nhân |
| `RENTER` | gợi ý cá nhân | `JwtGuard` | — |
| `LANDLORD` | như trên (không gợi ý phòng của chính mình) | lọc `ownerId` | — |
| `ADMIN` | như trên | — | — |

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| lịch sử đã lưu của người dùng | chỉ chính người đó (không trả ra) | người khác | `BR-DATA-001` |

---

# 10. AI

Không gọi mô hình học máy; là công thức toán học thuần trong code. Không gửi dữ liệu ra ngoài. Vì vậy đây là module an toàn về quyền riêng tư nhất trong ba module "thông minh".

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| Cosine similarity có trọng số | Chấm điểm khớp | vector giá/diện tích/tiện nghi → 0..1 | không gọi mạng; không rò dữ liệu | — |
| `buildReason` | Câu giải thích | chênh giá ±20%, tiện nghi ≥ 50% tần suất, đánh giá ≥ 4.0 | câu cố định, không sinh bằng AI | — |

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-REC-01` | Khối gợi ý trang chủ | `/(main)` | mọi người | `room.api.ts` |
| `SCR-REC-02` | Phòng tương tự trong trang chi tiết | `/(main)/rooms/[id]` | mọi người | `room.api.ts` |

Component: `components/room/room-recommendation.tsx`, `related-room-card.tsx`.

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | chấm tối đa 100 ứng viên, `limit` mặc định 8 | chưa đo | `getRecommendations` |
| Bộ nhớ | vector nhỏ (2 + số tiện nghi) | — | `cosineSimilarity` |
| Cá nhân hoá | cần ít nhất 1 phòng quan tâm | — | `getLikedRooms` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| — | Trọng số viết cứng trong code (`WEIGHT_PRICE`…) | đổi phải sửa code, không thử được | đưa vào cấu hình |
| — | Chỉ xét 100 ứng viên đầu theo rating/ngày | phòng tốt nhưng nằm ngoài 100 bị bỏ | lấy mẫu ngẫu nhiên hoặc theo khu vực |
| — | Vector chuẩn hoá theo giá/diện tích trung bình của người dùng | người dùng chỉ thích 1 phòng thì hồ sơ lệch | làm mượt (prior) khi ít mẫu |
| — | `any` dùng nhiều (`rooms: any[]`, `room: any`) | mất kiểu | định nghĩa kiểu trong `packages/types` |
| chưa có mã | Không có nhóm `BR-REC` | luật không truy vết được | chủ dự án cấp dải mã |
| `ENG-003` | Không có test | đổi trọng số không ai biết hỏng | test bảng + test thuộc tính |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-REC-001` | Không có phòng đã lưu/đánh giá → trả `type: popular` | đơn vị | chưa |
| `AC-REC-002` | Ứng viên không bao gồm phòng của chính người dùng | đơn vị | chưa |
| `AC-REC-003` | Ứng viên không bao gồm phòng đã lưu | đơn vị | chưa |
| `AC-REC-004` | Chỉ phòng `AVAILABLE` được gợi ý | đơn vị | chưa |
| `AC-REC-005` | Điểm khớp luôn trong 0–100 | thuộc tính | chưa |
| `AC-REC-006` | Phòng khớp giá trong ±20% có lý do "giá phù hợp ngân sách" | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-REC-001` | chưa có mã | `AC-REC-001` | — | thiếu dải `BR-REC` |
| `FR-REC-002`, `FR-REC-006` | — | `AC-REC-005` | — | `any` |
| `FR-REC-003` | — | `AC-REC-006` | — | — |
| `FR-REC-004` | — | `AC-REC-001` | — | — |
| `FR-REC-005` | `BR-ROOM-006` | `AC-REC-002…004` | — | — |
