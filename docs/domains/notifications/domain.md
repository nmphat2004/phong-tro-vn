# Miền: thông báo (notifications)

> **Tóm tắt:** Hộp thông báo trong ứng dụng và tùy chọn nhận thông báo. Module chỉ lưu và đọc thông báo; nơi phát (đánh giá, chat, gian lận) tự gọi `create`. Email gửi ở module `auth` (mail service), không thuộc module này.
> **Đọc khi:** Sửa `backend/src/notifications/`, thêm loại thông báo mới, hoặc làm chuông/hộp thư trong giao diện.
> **Không cần đọc nếu:** Chỉ làm chat hay đánh giá (đọc domain tương ứng; nơi đó gọi tới đây).

---

# 0. Thẻ module

```yaml
module: notifications
thu_muc: backend/src/notifications/
so_huu:
  - Notification
  - NotificationPreference
khong_so_huu:
  - User          # users
api:
  - GET /notifications
  - GET /notifications/unread-count
  - PUT /notifications/:id/read
  - PUT /notifications/read-all
  - GET /notifications/preferences
  - POST /notifications/preferences
su_kien_ws:
  - notification_created   # phát qua ChatGateway khi có thông báo mới
man_hinh:
  - SCR-NOTIF-01: /profile
phu_thuoc:
  - chat          # ChatGateway phát sự kiện notification_created
```

---

# 1. Tổng quan

- **Bài toán:** người dùng cần biết khi có tin nhắn mới, đánh giá mới trên phòng của mình, hoặc đánh giá bị đưa vào kiểm duyệt — mà không phải tải lại trang.
- **Mục tiêu đo được:** chưa có số. Ứng viên: thời gian từ sự kiện tới khi chuông cập nhật (mục tiêu < 1 giây khi online).
- **Phạm vi:** lưu thông báo, danh sách, đếm chưa đọc, đánh dấu đã đọc, tùy chọn nhận.
- **Ngoài phạm vi:** gửi email (module `auth` có `mail.service.ts`), nội dung nghiệp vụ sinh ra thông báo (`reviews`, `chat`, `fraud`).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-NOTIF-001` | Tạo thông báo (gọi từ module khác) | hiện có | `notifications.service.ts` `create` |
| `FR-NOTIF-002` | Danh sách 30 thông báo gần nhất | hiện có | `getMyNotifications` |
| `FR-NOTIF-003` | Đếm số chưa đọc (trừ tin nhắn chat) | hiện có | `getUnreadCount` |
| `FR-NOTIF-004` | Đánh dấu một thông báo đã đọc | hiện có | `markRead` |
| `FR-NOTIF-005` | Đánh dấu tất cả đã đọc | hiện có | `markAllRead` |
| `FR-NOTIF-006` | Tùy chọn nhận thông báo | hiện có | `getPreferences`, `updatePreferences` |
| `FR-NOTIF-007` | Đẩy sự kiện `notification_created` qua WebSocket | hiện có | `chat.gateway.ts` `emitNotificationCreated` |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Thông báo | `Notification` | Một mục trong hộp thư | `schema.prisma` |
| Loại thông báo | `Notification.type` | Chuỗi: `NEW_MESSAGE`, `NEW_REVIEW`, `REVIEW_FLAGGED_FRAUD`; **chưa phải enum** | `schema.prisma` |
| Chưa đọc | `Notification.isRead = false` | Có index `(userId, isRead, createdAt)` | `schema.prisma` |
| Liên kết | `Notification.link` | Đường dẫn mở khi bấm | `schema.prisma` |
| Tùy chọn nhận | `NotificationPreference` | 4 công tắc: `newMessage`, `savedListing`, `newReview`, `priceAlert` | `schema.prisma` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `Notification`, `NotificationPreference`.
- **Không bao giờ sở hữu:** nội dung gây ra thông báo.
- **Gọi trực tiếp:** không gọi module nào; bị gọi bởi `reviews`, `chat`, `fraud`.
- **Đường CSDL:** chỉ qua `PrismaService` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Số chưa đọc **trừ** `NEW_MESSAGE` | `BR-CHAT-006` | Chat có bộ đếm riêng, không muốn đếm hai lần | `getUnreadCount` lọc `type: { not: 'NEW_MESSAGE' }` |
| Danh sách giới hạn 30, không phân trang | — | Đủ cho hộp thư gọn | `getMyNotifications` `take: 30` |
| Tùy chọn tạo bằng `upsert`, mặc định bật hết | `BR-NOTIF` (chưa có mã) | Người dùng mới vẫn nhận thông báo | `getPreferences` |
| Đẩy qua WebSocket của chat | — | Tận dụng sẵn kết nối, không dựng gateway thứ hai | `chat.gateway.ts` |

---

# 5. Mô hình miền

```mermaid
erDiagram
    User ||--o{ Notification : "nhận"
    User ||--o| NotificationPreference : "đặt"
    Notification {
        string id PK
        string userId FK
        string type
        string title
        string content
        string link
        bool isRead
        datetime createdAt
    }
    NotificationPreference {
        string userId PK
        bool newMessage
        bool savedListing
        bool newReview
        bool priceAlert
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Notification` | `notifications` | ghi, gốc | chưa đọc/đã đọc | [data-model.md](../../architecture/data-model.md) mục 2 |
| `NotificationPreference` | `notification_preferences` | ghi | 4 công tắc | — |

---

# 6. Luồng nghiệp vụ

## 6.1 Có đánh giá mới → chuông cập nhật

```mermaid
sequenceDiagram
    autonumber
    participant R as ReviewsService
    participant N as NotificationsService
    participant P as Prisma
    participant D as PostgreSQL
    participant G as ChatGateway
    participant W as Next.js (chuông)
    R->>N: create({ userId: chủ phòng, type: NEW_REVIEW })
    N->>P: notification.create
    P->>D: INSERT
    R-->>G: emitNotificationCreated(ownerId)
    G->>W: notification_created (socket)
    W->>W: tải lại số chưa đọc qua GET /notifications/unread-count
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Module phát | Tạo thông báo | — | `reviews.service.ts` dòng 229–238 |
| 2 | Service | Ghi một dòng `Notification` | — | `notifications.service.ts` `create` |
| 3 | Gateway | Phát `notification_created` tới mọi socket của người nhận | chỉ khi đang online | `chat.gateway.ts` dòng 208–214 |
| 4 | Frontend | Nghe sự kiện và tải lại số chưa đọc | — | `components/profiles/notification.tsx` |

---

# 7. Quy tắc nghiệp vụ

`business-rules.md` **chưa có nhóm `BR-NOTIF`**. Các dòng dưới đây là hành vi đang chạy trong code; mã dành cho chúng chưa được cấp — ghi nhận ở mục 13, chờ chủ dự án quyết có cấp dải `BR-NOTIF-<NNN>` hay gộp vào `BR-CHAT-006`.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-CHAT-006` | Gửi tin thì tạo thông báo `NEW_MESSAGE`; số chưa đọc của chat không cộng trùng vào chuông thông báo | `getUnreadCount` trừ `NEW_MESSAGE` | code |
| chưa có mã | Người dùng chỉ đọc/sửa thông báo và tùy chọn của chính mình | `markRead` lọc `{ id, userId }`; mọi route sau `JwtGuard` | code |
| chưa có mã | Tùy chọn tắt một loại thì **không** được tạo thông báo loại đó | — | **chưa code**: `create` không kiểm tùy chọn người nhận |

Điểm quan trọng: `NotificationPreference` hiện **chỉ được lưu, không được áp dụng**. Người dùng tắt `newReview` vẫn nhận thông báo đánh giá mới. Đây là lỗi nghiệp vụ thật, ghi ở mục 13.

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /notifications` | 30 thông báo gần nhất | `JwtGuard` | — | 401 | `lib/api/notification.api.ts` |
| `GET /notifications/unread-count` | Số chưa đọc | `JwtGuard` | — | 401 | `notification.api.ts` |
| `PUT /notifications/:id/read` | Đánh dấu một cái | `JwtGuard` | — | 401 | `notification.api.ts` |
| `PUT /notifications/read-all` | Đánh dấu tất cả | `JwtGuard` | — | 401 | `notification.api.ts` |
| `GET /notifications/preferences` | Đọc tùy chọn (tạo mặc định nếu chưa có) | `JwtGuard` | — | 401 | `notification.api.ts` |
| `POST /notifications/preferences` | Cập nhật tùy chọn | `JwtGuard` | 4 boolean | 400, 401 | `notification.api.ts` |

Sự kiện Socket.io (phát từ `chat.gateway.ts`):

| Sự kiện | Chiều | Payload | Điều kiện |
|---|---|---|---|
| `notification_created` | ra | không có (chỉ tín hiệu) | người nhận đang có socket |

Lưu ý: `markRead`/`markAllRead` trả `{ success: true }` kể cả khi không có dòng nào khớp — không phân biệt "không tìm thấy" với "đã đọc".

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Đọc, đánh dấu, đặt tùy chọn của mình | `JwtGuard` + lọc `userId` | không thấy thông báo người khác |
| `LANDLORD` | như trên | như trên | — |
| `ADMIN` | như trên (không có bảng thông báo hệ thống) | như trên | — |

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `Notification.content` | chủ thông báo | người khác | `BR-DATA-001` |

---

# 10. AI

Không có.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-NOTIF-01` | Hộp thông báo trong Hồ sơ | `/(main)/profile` | mọi người | `notification.api.ts` |
| — | Chuông trên thanh đầu trang | `/(main)/*` | mọi người | `notification.api.ts` + socket |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Giới hạn dữ liệu | 30 thông báo gần nhất, không phân trang | — | `getMyNotifications` |
| Hiệu năng | index `(userId, isRead, createdAt)` | — | `schema.prisma` |
| Thời gian thực | sự kiện đẩy qua socket, không polling | — | `chat.gateway.ts` |
| Lưu trữ | không có chính sách xóa cũ | — | chưa có |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| chưa có mã | **Tùy chọn nhận không được áp dụng**: `create` không đọc `NotificationPreference` | người dùng tắt mà vẫn nhận | kiểm tùy chọn trong `create` theo `type` |
| chưa có mã | `Notification.type` là chuỗi tự do | loại sai chính tả, không lọc được | enum |
| chưa có mã | Không có chính sách xóa/giữ thông báo | bảng phình mãi | job xóa quá 90 ngày hoặc phân trang |
| — | `markRead` không báo lỗi khi id không tồn tại | frontend không biết | trả 404 |
| — | Không có nhóm `BR-NOTIF` trong `business-rules.md` | luật không truy vết được | chủ dự án cấp dải mã |
| `ENG-003` | Không có test | — | test lọc `userId`, đếm trừ `NEW_MESSAGE` |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-NOTIF-001` | Người A không đánh dấu đọc được thông báo của B | đơn vị | chưa |
| `AC-NOTIF-002` | `unread-count` không đếm `NEW_MESSAGE` | đơn vị | chưa |
| `AC-NOTIF-003` | Tắt `newReview` → không tạo thông báo `NEW_REVIEW` | đơn vị | chưa (hiện sẽ đỏ vì lỗi ở mục 13) |
| `AC-NOTIF-004` | Chưa có bản ghi tùy chọn → `GET` tạo mặc định bật hết | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-NOTIF-001` | chưa có mã | `AC-NOTIF-003` | — | tùy chọn không áp dụng |
| `FR-NOTIF-002…005` | `BR-CHAT-006` | `AC-NOTIF-001`, `AC-NOTIF-002` | — | — |
| `FR-NOTIF-006` | chưa có mã | `AC-NOTIF-004` | — | thiếu dải `BR-NOTIF` |
| `FR-NOTIF-007` | — | — | — | — |
