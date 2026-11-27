# Miền: quản trị (admin)

> **Tóm tắt:** Bề mặt duyệt của nền tảng: thống kê, quản lý người dùng, duyệt và ẩn tin, duyệt và xóa đánh giá, xử lý báo cáo. Admin là người quyết cuối cùng nhưng mọi hành động của admin phải để lại vết.
> **Đọc khi:** Sửa `backend/src/admin/`, thêm thao tác kiểm duyệt, hoặc làm màn quản trị.
> **Không cần đọc nếu:** Chỉ làm luồng người dùng thường (đọc domain tương ứng).

---

# 0. Thẻ module

```yaml
module: admin
thu_muc: backend/src/admin/
so_huu:
  - Report        # trạng thái xử lý báo cáo
khong_so_huu:
  - User          # users
  - Room          # rooms — admin chỉ đổi status/xóa
  - Review        # reviews — admin chỉ đổi isVerified/xóa
api:
  - GET /admin/stats
  - GET /admin/users
  - PUT /admin/users/:id/ban
  - PUT /admin/users/:id/verify
  - GET /admin/rooms
  - PUT /admin/rooms/:id/status
  - GET /admin/rooms/:id/fraud
  - DELETE /admin/rooms/:id
  - GET /admin/reviews
  - GET /admin/reviews/:id/fraud
  - PUT /admin/reviews/:id/status
  - DELETE /admin/reviews/:id
  - GET /admin/reports
  - PUT /admin/reports/:id/status
su_kien_ws: không có
man_hinh:
  - SCR-ADMIN-01: /admin/dashboard
  - SCR-ADMIN-02: /admin/users
  - SCR-ADMIN-03: /admin/rooms
  - SCR-ADMIN-04: /admin/reviews
  - SCR-ADMIN-05: /admin/reports
phu_thuoc:
  - fraud
  - auth
```

---

# 1. Tổng quan

- **Bài toán:** nền tảng phòng trọ chỉ đáng tin nếu có người kiểm duyệt: chặn tài khoản xấu, ẩn tin rác, duyệt đánh giá thật, xử lý khiếu nại. Không có admin thì bộ lọc gian lận tự động không đủ.
- **Mục tiêu đo được:** chưa có số. Ứng viên: thời gian xử lý một báo cáo, tỷ lệ đánh giá chờ duyệt quá 24 giờ.
- **Phạm vi:** số tổng quan, danh sách và thao tác trên người dùng/tin/đánh giá/báo cáo, xem điểm gian lận.
- **Ngoài phạm vi:** thuật toán chấm gian lận (`fraud`), nội dung tin (`rooms`), nội dung đánh giá (`reviews`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-ADMIN-001` | Số tổng quan (người dùng, tin, đánh giá, báo cáo chờ, đánh giá bị gắn cờ) | hiện có | `admin.service.ts` `getStats` |
| `FR-ADMIN-002` | Danh sách người dùng, phân trang | hiện có | `getUsers` |
| `FR-ADMIN-003` | Khóa/mở khóa tài khoản | hiện có | `toggleUserBan` |
| `FR-ADMIN-004` | Đánh dấu/bỏ đánh dấu xác thực người dùng | hiện có | `toggleUserVerification` |
| `FR-ADMIN-005` | Danh sách tin theo trạng thái, kèm điểm gian lận | hiện có | `getRooms` |
| `FR-ADMIN-006` | Đổi trạng thái tin | hiện có | `changeRoomStatus` |
| `FR-ADMIN-007` | Xem điểm gian lận một tin | hiện có | `analyzeRoomFraud` |
| `FR-ADMIN-008` | Xóa tin | hiện có | `removeRoom` |
| `FR-ADMIN-009` | Danh sách đánh giá kèm điểm gian lận | hiện có | `getReviews` |
| `FR-ADMIN-010` | Duyệt/bỏ duyệt đánh giá | hiện có | `changeReviewStatus` |
| `FR-ADMIN-011` | Xóa đánh giá | hiện có | `removeReview` |
| `FR-ADMIN-012` | Danh sách và cập nhật trạng thái báo cáo | hiện có | `getReports`, `updateReportStatus` |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Khóa tài khoản | `User.isDeleted = true` | Xóa mềm; người bị khóa không đăng nhập được | `schema.prisma`, `BR-USER-007` |
| Xác thực người dùng | `User.isVerified` | Huy hiệu tin cậy; admin đặt tay | `schema.prisma` |
| Đánh giá bị gắn cờ | `Review.isVerified = false` | Chờ duyệt; không hiện công khai | `BR-REVIEW-005` |
| Trạng thái báo cáo | `Report.status` | Chuỗi tự do, mặc định `pending`; **chưa phải enum** | `schema.prisma` |
| Điểm gian lận | kết quả `FakeListingService` / `FakeReviewService` | 0–100, kèm lý do | domain `fraud` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** trạng thái `Report`; các trường kiểm duyệt của `User`, `Room`, `Review` (đổi qua service của module chủ nếu có, hiện admin ghi trực tiếp bằng Prisma).
- **Không bao giờ sở hữu:** nội dung tin, nội dung đánh giá, thuật toán gian lận.
- **Gọi trực tiếp:** `fraud` (`analyzeRoom`, `analyze`), `auth` qua `AdminGuard`.
- **Đường CSDL:** chỉ qua `PrismaService` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Admin là người duyệt cuối | `BR-ADMIN-002` | Máy chỉ đề xuất, người quyết | Mọi endpoint `/admin` |
| Không khóa/xóa tài khoản `ADMIN` | `BR-ADMIN-006` | Tránh tự khóa hệ thống | `toggleUserBan` |
| Admin không báo cáo phòng | `BR-ADMIN-003` | Admin xử lý báo cáo, không tạo | `rooms.controller.ts` chặn |
| Danh sách tin/đánh giá tự chạy phân tích gian lận khi tải | — | Admin thấy ngay điểm khi mở danh sách | `getRooms`, `getReviews` |

---

# 5. Mô hình miền

```mermaid
erDiagram
    User ||--o{ Report : "gửi"
    Room ||--o{ Report : "bị báo cáo"
    Report {
        string id PK
        string roomId FK
        string reporterId FK
        string reason
        string status
        datetime createdAt
    }
    User {
        string id PK
        string role
        bool isDeleted
        bool isVerified
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Report` | `reports` | ghi trạng thái | chuỗi tự do | [data-model.md](../../architecture/data-model.md) mục 2 |
| `User` | `users` | ghi `isDeleted`, `isVerified` | — | domain `users` |
| `Room` | `rooms` | ghi `status`, xóa | 4 trạng thái | domain `rooms` |
| `Review` | `reviews` | ghi `isVerified`, xóa | — | domain `reviews` |

---

# 6. Luồng nghiệp vụ

## 6.1 Duyệt tin đang chờ

```mermaid
sequenceDiagram
    autonumber
    actor A as Admin
    participant W as Next.js /admin/rooms
    participant C as AdminController
    participant S as AdminService
    participant F as FakeListingService
    participant P as Prisma
    participant D as PostgreSQL
    A->>W: mở danh sách tin chờ
    W->>C: GET /admin/rooms?status=PENDING
    C->>C: JwtGuard + AdminGuard
    C->>S: getRooms(page, limit, status)
    S->>P: room.findMany kèm images, owner
    S->>F: analyzeRoom từng tin (không ghi)
    S-->>W: danh sách + điểm gian lận
    A->>W: bấm Duyệt
    W->>C: PUT /admin/rooms/:id/status {status: AVAILABLE}
    C->>S: changeRoomStatus(id, status)
    S->>P: room.update
    S-->>W: room
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Kiểm `JwtGuard` + `AdminGuard` | 401, 403 | `admin.controller.ts` dòng 17–19 |
| 2 | Service | Đọc danh sách, chạy phân tích gian lận cho từng tin | — | `admin.service.ts` `getRooms` |
| 3 | Service | Ghi trạng thái mới, **không kiểm cặp chuyển hợp lệ** | — | `changeRoomStatus`; xem `BR-ROOM-005` |

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md); không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-ADMIN-001` | Mọi endpoint `/admin` cần token hợp lệ và vai trò `ADMIN` | `admin.controller.ts` guard | code |
| `BR-ADMIN-002` | Admin là người duyệt cuối | — | code, chưa test |
| `BR-ADMIN-003` | Admin không tự báo cáo phòng | `rooms.controller.ts` | code |
| `BR-ADMIN-004` | Trạng thái báo cáo chỉ nhận tập giá trị cố định; đổi trạng thái ghi ai, khi nào | `updateReportStatus` | chưa code: `status` là chuỗi tự do |
| `BR-ADMIN-005` | Mỗi thao tác kiểm duyệt để lại vết | — | chưa code: không có bảng audit |
| `BR-ADMIN-006` | Không khóa, không xóa tài khoản `ADMIN` | `toggleUserBan` | code |
| `BR-ROOM-005` | Bảng chuyển trạng thái tin | `changeRoomStatus` | chưa code |

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /admin/stats` | Số tổng quan | `JwtGuard, AdminGuard` | — | 401, 403 | `lib/api/admin.api.ts` |
| `GET /admin/users` | Danh sách người dùng | như trên | `page`, `limit` | 401, 403 | `admin.api.ts` |
| `PUT /admin/users/:id/ban` | Khóa/mở khóa | như trên | — | 403, 404 | `admin.api.ts` |
| `PUT /admin/users/:id/verify` | Đổi xác thực | như trên | — | 403, 404 | `admin.api.ts` |
| `GET /admin/rooms` | Danh sách tin | như trên | `page`, `limit`, `status` | 401, 403 | `admin.api.ts` |
| `PUT /admin/rooms/:id/status` | Đổi trạng thái tin | như trên | `{ status }` | 400, 403, 404 | `admin.api.ts` |
| `GET /admin/rooms/:id/fraud` | Điểm gian lận tin | như trên | — | 403, 404 | `admin.api.ts` |
| `DELETE /admin/rooms/:id` | Xóa tin | như trên | — | 403, 404 | `admin.api.ts` |
| `GET /admin/reviews` | Danh sách đánh giá | như trên | `page`, `limit` | 401, 403 | `admin.api.ts` |
| `GET /admin/reviews/:id/fraud` | Điểm gian lận đánh giá | như trên | — | 403, 404 | `admin.api.ts` |
| `PUT /admin/reviews/:id/status` | Duyệt/bỏ duyệt | như trên | `{ isVerified }` | 400, 403, 404 | `admin.api.ts` |
| `DELETE /admin/reviews/:id` | Xóa đánh giá | như trên | — | 403, 404 | `admin.api.ts` |
| `GET /admin/reports` | Danh sách báo cáo | như trên | `page`, `limit` | 401, 403 | `admin.api.ts` |
| `PUT /admin/reports/:id/status` | Đổi trạng thái báo cáo | như trên | `{ status }` | 400, 403, 404 | `admin.api.ts` |

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | không | `AdminGuard` | — |
| `LANDLORD` | không | `AdminGuard` | — |
| `ADMIN` | mọi thao tác trên `/admin` | `admin.controller.ts` | không khóa/xóa admin; không báo cáo phòng |

`Role` enum là nợ khi chuyển sang năng lực ([ADR-011](../../architecture/decisions.md)).

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `User.email`, `User.phone` | `ADMIN` | công khai | `BR-DATA-001` |

---

# 10. AI

Không tự gọi mô hình. Dùng bộ luật điểm của `fraud` để hiển thị điểm cho admin quyết ([ADR-012](../../architecture/decisions.md)).

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| `FakeListingService` | Điểm tin trong danh sách | phòng → điểm, lý do | chỉ đọc khi xem danh sách (không ghi) | `BR-FRAUD-001…009` |
| `FakeReviewService` | Điểm đánh giá trong danh sách | review + người + IP → điểm | không tự đổi `isVerified` khi chỉ xem | `BR-FRAUD-001…009` |

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-ADMIN-01` | Tổng quan | `/(admin)/admin/dashboard` | `ADMIN` | `admin.api.ts` |
| `SCR-ADMIN-02` | Người dùng | `/(admin)/admin/users` | `ADMIN` | `admin.api.ts` |
| `SCR-ADMIN-03` | Tin đăng | `/(admin)/admin/rooms` | `ADMIN` | `admin.api.ts` |
| `SCR-ADMIN-04` | Đánh giá | `/(admin)/admin/reviews` | `ADMIN` | `admin.api.ts` |
| `SCR-ADMIN-05` | Báo cáo | `/(admin)/admin/reports` | `ADMIN` | `admin.api.ts` |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | danh sách tin/đánh giá chạy phân tích gian lận cho **từng** hàng | chưa đo; N+1 truy vấn tiềm ẩn | `getRooms`, `getReviews` |
| Giới hạn dữ liệu | `page`, `limit` mặc định 10 | — | `admin.controller.ts` |
| Bảo mật | mọi route sau `AdminGuard` | review | `BR-ADMIN-001` |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `BR-ADMIN-005` | Không có bảng audit; thao tác admin không để lại vết | không truy được ai đổi gì | thêm `AuditLog` |
| `BR-ADMIN-004` | `Report.status` là chuỗi tự do | giá trị sai lọt vào | enum + kiểm DTO |
| — | `changeRoomStatus` không kiểm cặp chuyển trạng thái (`BR-ROOM-005`) | admin đưa `RENTED` về `AVAILABLE` tùy ý | bảng chuyển + kiểm |
| — | `getRooms`/`getReviews` chạy phân tích gian lận từng hàng | chậm khi dữ liệu lớn | chấm sẵn trong lúc ghi, lưu điểm |
| `ENG-003` | Không có test | — | test quyền, chuyển trạng thái, xóa |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-ADMIN-001` | `RENTER` gọi `/admin/stats` → 403 | đơn vị | chưa |
| `AC-ADMIN-002` | Khóa tài khoản `ADMIN` → 400/403 | đơn vị | chưa |
| `AC-ADMIN-003` | Đổi trạng thái tin sang giá trị lạ → 400 | đơn vị | chưa |
| `AC-ADMIN-004` | Xóa tin → đánh giá, hội thoại, báo cáo liên quan cũng bị xóa (cascade) | tích hợp | chưa |
| `AC-ADMIN-005` | Đổi trạng thái báo cáo sai giá trị → 400 | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-ADMIN-001` | — | — | — | — |
| `FR-ADMIN-002…004` | `BR-ADMIN-001`, `BR-ADMIN-006` | `AC-ADMIN-001`, `AC-ADMIN-002` | `ADR-011` | `ENG-003` |
| `FR-ADMIN-005…008` | `BR-ADMIN-002`, `BR-ROOM-005` | `AC-ADMIN-003`, `AC-ADMIN-004` | — | N+1 phân tích |
| `FR-ADMIN-009…011` | `BR-ADMIN-002`, `BR-REVIEW-005` | — | `ADR-012` | — |
| `FR-ADMIN-012` | `BR-ADMIN-003`, `BR-ADMIN-004` | `AC-ADMIN-005` | — | thiếu audit |
