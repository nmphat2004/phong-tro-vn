# Miền: trò chuyện (chat)

> **Tóm tắt:** Hội thoại một-một giữa người thuê và chủ phòng, gắn với một `Room`; tin nhắn là chứng từ không sửa, chưa đọc đếm theo `ConversationRead.lastReadAt`, realtime qua Socket.io namespace `chat` với REST làm đường dự phòng. Đếm chưa đọc và thông báo được tách làm hai số để không cộng trùng.
> **Đọc khi:** Sửa `backend/src/chat/`, đổi sự kiện Socket.io, đổi cách đếm tin chưa đọc, hoặc làm màn `/chat`.
> **Không cần đọc nếu:** Chỉ sửa thông báo (`notifications`) hoặc trang chi tiết phòng.

---

# 0. Thẻ module

```yaml
module: chat
thu_muc: backend/src/chat/
so_huu:
  - Conversation
  - Message
  - ConversationRead
khong_so_huu:
  - Room              # rooms — chỉ đọc ownerId, title, price, ảnh chính
  - User              # users — chỉ đọc fullName, avatarUrl của hai bên
  - Notification      # notifications — chat gọi service để tạo, không ghi trực tiếp
api:
  - GET /chat/conversations
  - GET /chat/unread-summary
  - GET /chat/conversations/:id/messages
  - POST /chat/conversations
  - PATCH /chat/conversations/:id/read
  - POST /chat/conversations/:id/messages
su_kien_ws:
  - join_conversation
  - leave_conversation
  - send_message
  - typing
  - stop_typing
  - new_message
  - user_online
  - user_offline
  - online_users
  - user_typing
  - user_stop_typing
  - unread_summary
  - notification_created
man_hinh:
  - SCR-CHAT-01: /chat
phu_thuoc:
  - notifications
  - auth
```

---

# 1. Tổng quan

- **Bài toán:** người thuê cần hỏi chủ phòng "còn trống không, điện nước thế nào" ngay trên nền tảng, có lưu vết, thay vì gọi điện lộ số; chủ phòng cần một hộp thư chung cho mọi phòng đang đăng.
- **Mục tiêu đo được:** chưa có số. Ứng viên: độ trễ tin nhắn WebSocket, tỷ lệ tin nhắn nhận được khi cả hai bên đã đóng tab.
- **Phạm vi:** mở hội thoại theo phòng, danh sách hội thoại, phân trang tin nhắn, gửi tin realtime và qua REST, đánh dấu đã đọc, đếm chưa đọc, trạng thái online/offline, chỉ báo "đang gõ", tạo thông báo `NEW_MESSAGE` cho người nhận.
- **Ngoài phạm vi:** nội dung thông báo và tuỳ chọn nhận (`notifications`), quyết định ai được đánh giá phòng dựa trên hội thoại (`reviews` đọc `Conversation`), đổi chủ phòng (`rooms`), gửi ảnh trong chat (không có).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-CHAT-001` | Mở hoặc lấy lại hội thoại theo phòng | hiện có | `chat.service.ts` `getOrCreateConversation` |
| `FR-CHAT-002` | Danh sách hội thoại của tôi kèm tin cuối và số chưa đọc | hiện có | `chat.service.ts` `getConversations` |
| `FR-CHAT-003` | Phân trang tin nhắn trong một hội thoại, tự đánh dấu đã đọc | hiện có | `chat.service.ts` `getMessages` |
| `FR-CHAT-004` | Gửi tin qua WebSocket, tự phát cho cả hai bên | hiện có | `chat.gateway.ts` `handleMessage`, `broadcastNewMessage` |
| `FR-CHAT-005` | Gửi tin qua REST khi socket không kết nối | hiện có | `chat.controller.ts` `sendMessage` |
| `FR-CHAT-006` | Đánh dấu hội thoại đã đọc | hiện có | `chat.service.ts` `markConversationAsRead` |
| `FR-CHAT-007` | Đếm gộp chưa đọc chat + thông báo, trừ `NEW_MESSAGE` | hiện có | `chat.service.ts` `getUnreadSummary` |
| `FR-CHAT-008` | Danh sách người đang online, sự kiện online/offline | hiện có | `chat.gateway.ts` `handleConnection`, `handleDisconnect` |
| `FR-CHAT-009` | Chỉ báo đang gõ / dừng gõ | hiện có | `chat.gateway.ts` `handleTyping`, `handleStopTyping` |
| `FR-CHAT-010` | Đẩy lại số chưa đọc và tín hiệu có thông báo mới qua socket | hiện có | `chat.gateway.ts` `emitUnreadSummary`, `emitNotificationCreated` |
| `FR-CHAT-011` | Xác thực JWT và kiểm quyền vào phòng khi kết nối/join | hiện có | `chat.gateway.ts` `handleConnection`, `handleJoin` |
| `FR-CHAT-012` | Tìm kiếm và lọc hội thoại ở giao diện (chỉ phía trình duyệt) | hiện có | `frontend/src/app/(main)/chat/page.tsx` `conversationList` |

Ghi chú: `frontend/src/stores/chat.store.ts` có `unreadCount`, `incrementUnread`, `resetUnread` nhưng không nơi nào gọi (xem mục 13). Không có tính năng đề xuất nào được ghi trong `docs/proposals/` cho module này.

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Cuộc trò chuyện / hội thoại | `Conversation` | Một cặp (phòng, người thuê) cùng chủ phòng của phòng đó | `schema.prisma` dòng 144–159 |
| Tin nhắn | `Message` | Nội dung văn bản, một người gửi, có `sentAt` | `schema.prisma` dòng 161–172 |
| Người gửi / người nhận | `Message.senderId`, người kia trong `Conversation` | Không có cột `receiverId`; người nhận suy ra từ `ownerId`/`renterId` | `chat.service.ts` dòng 232–235 |
| Người thuê của hội thoại | `Conversation.renterId` | Người mở hội thoại; cũng là người đi tìm phòng | `schema.prisma` |
| Chủ phòng của hội thoại | `Conversation.ownerId` | Chép từ `Room.ownerId` lúc tạo | `schema.prisma` |
| Mốc đã đọc | `ConversationRead.lastReadAt` | Mốc thời gian lần đọc cuối của một người trong một hội thoại | `schema.prisma` dòng 200–210 |
| Tin chưa đọc | `unreadCount` (tính lúc chạy) | Tin của người kia có `sentAt > lastReadAt` | `chat.service.ts` dòng 66–73 |
| Đang online | `connectedUsers` (bộ nhớ tiến trình) | Tập `userId` đang có ít nhất một socket | `chat.gateway.ts` dòng 29 |
| Phòng Socket.io | `client.join(conversationId)` | Tên phòng đúng bằng `Conversation.id` | `chat.gateway.ts` dòng 111 |
| Gửi dự phòng | `sendMessageViaApi` | Gửi qua REST khi socket chưa nối | `lib/api/chat.api.ts` dòng 77–86 |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** `Conversation`, `Message`, `ConversationRead`.
- **Không bao giờ sở hữu:** `Room` (chỉ đọc `ownerId`, `title`, `price`, ảnh chính); `User` (chỉ đọc `fullName`, `avatarUrl`); `Notification` (gọi `NotificationsService.create`, không ghi Prisma trực tiếp).
- **Gọi trực tiếp:** `notifications` — tạo thông báo `NEW_MESSAGE` sau mỗi tin (`chat.service.ts` dòng 236–242); `auth` — `JwtGuard` ở controller, `JwtService.verify` ở gateway.
- **Đường CSDL:** chỉ qua `PrismaService` ([ADR-007](../../architecture/decisions.md)).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Một hội thoại cho mỗi cặp (phòng, người thuê) | `BR-CHAT-002` | Tránh nhân bản hộp thư | `getOrCreateConversation` + `@@unique([roomId, renterId])` |
| Chủ phòng không tự mở hội thoại với mình | `BR-CHAT-001` | Không có ý nghĩa nghiệp vụ, chặn rác | `getOrCreateConversation` ném 403 |
| Tin nhắn là chứng từ, không sửa/xoá | `BR-CHAT-005`, nguyên tắc N4 | Giữ bằng chứng khi khiếu nại | `messages` không có `updatedAt`; không có endpoint sửa |
| Số chưa đọc chat và số thông báo tách riêng | `BR-CHAT-006` | Một tin nhắn vừa là tin vừa là thông báo, cộng cả hai là đếm hai lần | `getUnreadSummary`, `getUnreadCount` lọc `type != 'NEW_MESSAGE'` |
| Socket dùng lại access token JWT | [ADR-008](../../architecture/decisions.md) | Có sẵn token, không thêm cơ chế xác thực thứ hai | `handleConnection` verify bằng `JWT_SECRET` |
| Gateway và controller chạy chung tiến trình | [system-overview.md](../../architecture/system-overview.md) mục "Thành phần" | Không chia microservice | `ChatController` gọi thẳng `ChatGateway.broadcastNewMessage` |
| Danh sách socket giữ trong `Map` ở bộ nhớ | `LC-004` đã chốt ([ADR-017](../../architecture/decisions.md)) | Một bản chạy là đủ | Chạy nhiều bản thì tin chỉ tới tiến trình có socket |

---

# 5. Mô hình miền

```mermaid
erDiagram
    Room ||--o{ Conversation : "có hội thoại"
    User ||--o{ Conversation : "là người thuê"
    User ||--o{ Conversation : "là chủ phòng"
    Conversation ||--o{ Message : "chứa tin"
    Conversation ||--o{ ConversationRead : "theo dõi đã đọc"
    User ||--o{ Message : "gửi"
    User ||--o{ ConversationRead : "đọc"
    Conversation {
        string id PK
        string roomId FK
        string renterId FK
        string ownerId FK
        datetime createdAt
    }
    Message {
        string id PK
        string conversationId FK
        string senderId FK
        string content
        datetime sentAt
    }
    ConversationRead {
        string conversationId PK
        string userId PK
        datetime lastReadAt
    }
    Notification {
        string id PK
        string userId FK
        string type
    }
```

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| `Conversation` | `conversations` | ghi, gốc tập hợp | duy nhất theo `(roomId, renterId)`; xoá cascade theo phòng | [data-model.md](../../architecture/data-model.md) mục 2 |
| `Message` | `messages` | ghi, con | không sửa; cascade theo hội thoại | — |
| `ConversationRead` | `conversation_reads` | ghi (upsert) | một dòng mỗi người mỗi hội thoại | — |
| `Room` | `rooms` | đọc | — | domain `rooms` |
| `Notification` | `notifications` | đọc/ghi gián tiếp qua `notifications` | — | domain `notifications` |

---

# 6. Luồng nghiệp vụ

## 6.1 Mở hội thoại từ trang phòng

```mermaid
sequenceDiagram
    autonumber
    actor R as Người thuê
    participant W as Next.js /chat?roomId=
    participant C as ChatController
    participant S as ChatService
    participant P as Prisma
    participant D as PostgreSQL
    R->>W: bấm "Liên hệ qua chat" ở /rooms/[id]
    W->>W: useQuery tải danh sách hội thoại
    alt đã có hội thoại với phòng này
        W->>W: chọn thẳng hội thoại có sẵn
    else chưa có
        W->>C: POST /chat/conversations { roomId }
        C->>C: JwtGuard
        C->>S: getOrCreateConversation(userId, dto)
        S->>P: room.findUnique
        alt phòng không tồn tại
            S-->>W: 404
        else phòng của chính mình
            S-->>W: 403 Cannot chat with yourself
        else hợp lệ
            S->>P: conversation.findUnique(roomId_renterId)
            alt đã có
                S-->>W: hội thoại cũ
            else chưa có
                S->>P: INSERT conversation (ownerId = room.ownerId)
                S->>P: INSERT conversation_reads cho hai bên
                S-->>W: hội thoại mới
            end
        end
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Web | Nếu đã có hội thoại với `roomId` trong danh sách thì chọn, không gọi tạo | — | `chat/page.tsx` dòng 116–135 |
| 2 | Controller | Kiểm JWT | 401 | `chat.controller.ts` dòng 21, 53–57 |
| 3 | Service | Đọc phòng, chặn tự chat | 404, 403 | `chat.service.ts` dòng 141–148 |
| 4 | Service | Tìm hội thoại cũ rồi mới tạo | — | dòng 170–189 |
| 5 | Service | Tạo `ConversationRead` tuỳ chọn cho cả hai bên | `skipDuplicates` | dòng 191–197 |

Race: hai lần gọi đồng thời cùng `roomId` có thể cùng qua bước 4 và cùng `create`; lần sau vi phạm `@@unique` và trả lỗi CSDL chưa được bắt (xem mục 13). Luồng hiện tại chỉ chặn bằng `processedRoomIdRef` ở trình duyệt (`chat/page.tsx` dòng 63, 119).

## 6.2 Gửi tin qua Socket.io

```mermaid
sequenceDiagram
    autonumber
    actor S1 as Người gửi
    participant WS as Next.js useSocket
    participant G as ChatGateway
    participant C as ChatService
    participant N as NotificationsService
    participant P as Prisma
    actor S2 as Người nhận
    S1->>WS: Enter
    WS->>G: emit send_message {conversationId, content}
    G->>C: saveMessage(senderId, dto)
    C->>P: đọc hội thoại
    alt không phải người trong hội thoại
        C-->>G: 403 Not your conversation
        G-->>WS: {success: false, error}
    else hợp lệ
        C->>P: INSERT message
        C->>N: create NEW_MESSAGE cho người nhận
        C-->>G: message
        G->>G: emit new_message vào room conversationId
        G->>S2: emit new_message trực tiếp (mọi socket)
        G->>S1: emit unread_summary
        G->>S2: emit unread_summary + notification_created
        G-->>WS: {success: true, message}
    end
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Gateway | Bắt lỗi và trả `{success:false}` cho client | lỗi bị nuốt, chỉ trả chuỗi `error.message` | `chat.gateway.ts` dòng 129–147 |
| 2 | Service | Kiểm người gửi thuộc hội thoại | 404, 403 | `chat.service.ts` dòng 202–214 |
| 3 | Service | Ghi tin, kèm `sender` và `conversation` để phát đi | — | dòng 216–230 |
| 4 | Service | Suy người nhận và tạo thông báo `NEW_MESSAGE` | lỗi thông báo chặn cả gửi tin | dòng 232–242 |
| 5 | Gateway | Phát tin cho room và cho mọi socket của người nhận | client tự dedupe theo `id` | `chat.gateway.ts` dòng 150–174 |

## 6.3 Đọc tin và đánh dấu đã đọc

`GET /chat/conversations/:id/messages` đọc tối đa `limit` (mặc định 20) tin mới nhất theo `sentAt desc` rồi `reverse()` để trả tăng dần, và **gọi `markConversationAsRead` ngay trong lần đọc** (`chat.service.ts` dòng 116). Màn `/chat` còn gọi riêng `PATCH /chat/conversations/:id/read` khi bấm vào một hội thoại trong danh sách (`chat/page.tsx` dòng 286–309). `join_conversation` kiểm quyền bằng `canAccessConversation` trước khi vào room (`chat.gateway.ts` dòng 97–116).

## 6.4 Số chưa đọc và tổng gộp

`getUnreadSummary` đếm từng hội thoại bằng một truy vấn `count` riêng (vòng lặp `await`), rồi cộng thêm số thông báo chưa đọc trừ loại `NEW_MESSAGE` (`chat.service.ts` dòng 272–311). `unread_summary` được đẩy lại cho cả người gửi và người nhận sau mỗi tin.

---

# 7. Quy tắc nghiệp vụ

Dẫn từ [business-rules.md](../../business-rules.md) mục 4 "Trò chuyện"; không chép nguyên văn.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-CHAT-001` | Chủ phòng không mở hội thoại với chính mình | `chat.service.ts` `getOrCreateConversation` | code, chưa test |
| `BR-CHAT-002` | Một cặp (phòng, người thuê) một hội thoại | `getOrCreateConversation` + `@@unique([roomId, renterId])` | máy: khóa CSDL; code chưa bắt lỗi race |
| `BR-CHAT-003` | Chỉ hai người trong hội thoại được đọc, gửi, đánh dấu đã đọc | `getMessages`, `saveMessage`, `markConversationAsRead`, `canAccessConversation` | code đủ ở REST và bước `join`; chưa test |
| `BR-CHAT-004` | Socket phải có token hợp lệ, sai thì ngắt ngay | `chat.gateway.ts` `handleConnection` | code; nhánh lỗi bị `catch {}` im lặng |
| `BR-CHAT-005` | Tin đã gửi không sửa, không xoá nội dung | `messages` không có `updatedAt`; không có endpoint sửa/xoá | máy: cấu trúc bảng |
| `BR-CHAT-006` | Gửi tin tạo `NEW_MESSAGE`; số chưa đọc chat không cộng trùng số thông báo | `saveMessage`; `getUnreadSummary`, `getUnreadCount` lọc `type != 'NEW_MESSAGE'` | code, chưa test |
| `BR-CHAT-007` | Tin chưa đọc = tin người kia có `sentAt > lastReadAt`, thiếu bản ghi thì tính từ mốc 0 | `getConversations` dòng 66–73, `getUnreadSummary` dòng 292 | code, chưa test |
| `BR-CHAT-008` | `Conversation.ownerId` luôn bằng `Room.ownerId` | chép lúc tạo (`getOrCreateConversation` dòng 186); không có ràng buộc CSDL, không có hàm đồng bộ | lệch: chuyển chủ phòng làm sai lệch |

Chưa có mã BR cho các hành vi sau, đang do code quyết (cần cấp mã ở `business-rules.md` trước khi thành luật):

- `typing`, `stop_typing`, `leave_conversation` không kiểm quyền — chỉ `join_conversation` kiểm (`chat.gateway.ts` dòng 119–197).
- `SendMessageDto` không giới hạn độ dài `content` (`dto/chat.dto.ts` dòng 11–21).

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /chat/conversations` | Danh sách hội thoại + tin cuối + `unreadCount`; sắp theo `createdAt desc` | `JwtGuard` | — | 401 | `lib/api/chat.api.ts` `getConversations` |
| `GET /chat/unread-summary` | `{ chatUnreadCount, notificationUnreadCount, totalUnreadCount }` | `JwtGuard` | — | 401 | `getUnreadSummary` |
| `GET /chat/conversations/:id/messages` | Phân trang tin nhắn, tự đánh dấu đã đọc | `JwtGuard` | `page` (mặc định 1), `limit` (mặc định 20), không khai kiểu ở controller | 401, 403, 404 | `getMessages` |
| `POST /chat/conversations` | Mở hoặc lấy lại hội thoại theo phòng | `JwtGuard` | `CreateConversationDto { roomId: uuid }` | 400, 401, 403, 404 | `getOrCreateConversation` |
| `PATCH /chat/conversations/:id/read` | Đặt `lastReadAt = now` | `JwtGuard` | — | 401, 403, 404 | `markConversationRead` |
| `POST /chat/conversations/:id/messages` | Gửi tin qua HTTP rồi phát socket | `JwtGuard` | `SendMessageHttpDto { content }` | 400, 401, 403, 404 | `sendMessageViaApi` |

Không có endpoint xoá hội thoại hay sửa tin. Không có endpoint `leave`/`typing` qua REST.

Sự kiện Socket.io — namespace `chat`, CORS `origin: process.env.FRONTEND_URL` (`chat.gateway.ts` dòng 20–23). Client nối tại `${NEXT_PUBLIC_API_URL}/chat` với `auth: { token }` và `transports: ['websocket']` (`useSocket.ts` dòng 28–31):

| Sự kiện | Chiều | Payload | Điều kiện |
|---|---|---|---|
| `join_conversation` | vào | `conversationId: string` | kiểm `canAccessConversation`, sai trả `{ success: false }` |
| `leave_conversation` | vào | `conversationId: string` | không kiểm quyền |
| `send_message` | vào | `{ conversationId, content }` | kiểm người trong hội thoại qua `saveMessage`; trả `{ success, message }` hoặc `{ success: false, error }` |
| `typing` | vào | `conversationId: string` | không kiểm quyền |
| `stop_typing` | vào | `conversationId: string` | không kiểm quyền |
| `new_message` | ra | `Message` kèm `sender`, `conversation` | phát vào room `conversationId` và trực tiếp tới mọi socket của người nhận |
| `online_users` | ra | `string[]` (danh sách `userId`) | gửi cho client vừa nối |
| `user_online` | ra | `userId: string` | phát toàn namespace khi người đó có socket đầu tiên |
| `user_offline` | ra | `userId: string` | phát toàn namespace khi socket cuối cùng đóng |
| `user_typing` | ra | `{ userId }` | tới những client khác trong room |
| `user_stop_typing` | ra | `{ userId }` | tới những client khác trong room |
| `unread_summary` | ra | `{ chatUnreadCount, notificationUnreadCount, totalUnreadCount }` | gửi cho từng socket của một người khi nối hoặc khi có tin; nội dung lấy từ `getUnreadSummary(userId)` |
| `notification_created` | ra | không có payload (tín hiệu) | gửi cho mọi socket của người nhận sau mỗi tin |

Lệch cần biết (xem mục 13): `typing`/`stop_typing` phát payload `{ userId }` nhưng `useSocket.ts` đọc `{ conversationId }`; `user_stop_typing` và `notification_created` không có listener phía web.

---

# 9. Phân quyền

`Role` enum hiện là cách phân quyền ([ADR-011](../../architecture/decisions.md), `LC-001` đã chốt). Module này **không** rẽ nhánh theo vai trò; nó kiểm theo tư cách thành viên hội thoại.

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | Mở hội thoại với chủ của phòng bất kỳ (không phải phòng mình), đọc/gửi/đánh dấu đọc hội thoại của mình | `chat.service.ts` dòng 95, 147, 209–214, 254 | không mở được hội thoại trên phòng mình |
| `LANDLORD` | Đọc/gửi trong các hội thoại có `ownerId = mình`; mở hội thoại với phòng của người khác như một người thuê | như trên; `getOrCreateConversation` đặt `ownerId = room.ownerId` | không tự mở hội thoại trên phòng mình (`BR-CHAT-001`) |
| `ADMIN` | Không có quyền đặc biệt: `JwtGuard` là guard duy nhất, admin chỉ thấy hội thoại mà mình là một bên | `chat.controller.ts` dòng 21 | không đọc được hội thoại của người khác |

Trường dữ liệu cần che ([business-rules.md](../../business-rules.md) mục 11):

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| `Message.content` | hai bên của hội thoại | người ngoài (403), admin (không có đường đọc) | `BR-CHAT-003` |
| `renter.fullName`, `renter.avatarUrl` | chủ phòng của hội thoại đó | người ngoài hội thoại | `BR-CHAT-003` |
| Số điện thoại người thuê | không trả ở bất kỳ endpoint chat nào | mọi người | `BR-DATA-004` |

---

# 10. AI

Không có.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-CHAT-01` | Hộp thư và cửa sổ trò chuyện | `/(main)/chat` (`?roomId=`, `?conversationId=`) | `RENTER`, `LANDLORD` | `lib/api/chat.api.ts`, `hooks/useSocket.ts` |

Vào từ: `/rooms/[id]` nút "Liên hệ qua chat" (`rooms/[id]/page.tsx` dòng 716, 833), `/dashboard` khối hội thoại (`dashboard/page.tsx` dòng 167), thông báo `NEW_MESSAGE` có `link: /chat?conversationId=...`. Màn `/chat` cũng đọc `useNotificationStore` để cập nhật số chưa đọc chung. Chi tiết bố cục: [screen-map.md](../../frontend/screen-map.md).

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | chưa đặt; `getConversations` và `getUnreadSummary` chạy một truy vấn `count` cho **từng** hội thoại (N+1) | chưa có | `chat.service.ts` dòng 64–80, 290–300 |
| Giới hạn dữ liệu | tin nhắn mặc định 20/trang, không chặn trần; màn `/chat` gọi `limit: 50` | đọc code | `chat.service.ts` dòng 83–88; `chat/page.tsx` dòng 93 |
| Chống trùng tin | client dedupe theo `msg.id` khi nhận `new_message` hai lần | đọc code | `chat.store.ts` dòng 46–51 |
| Phiên socket | `Map<userId, Set<socketId>>` trong bộ nhớ một tiến trình; mất khi khởi động lại | đọc code | `chat.gateway.ts` dòng 29 |
| Bảo mật | token qua `handshake.auth`; CORS chỉ đặt `FRONTEND_URL`, thiếu biến thì nhận mọi origin | `PIT-404` | `chat.gateway.ts` dòng 21; [pitfalls/security.md](../../pitfalls/security.md) |
| Dữ liệu cá nhân | nội dung tin nhắn giữ 24 tháng (`LC-010` đã chốt); ẩn mềm phòng giữ chứng từ (`BR-ROOM-008`, `LC-011` đã chốt) | `LC-010`, `BR-ROOM-008` | [data-model.md](../../architecture/data-model.md) mục 3.4 |
| Log | `Logger` của Nest ghi `userId` và `socketId` mỗi lần nối/ngắt, mỗi lần join (đã sửa ở `ENG-005`) | `BR-DATA-006` | `chat.gateway.ts` (`handleConnection`, `handleDisconnect`, `handleJoin`) |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `ENG-005` | ~~`chat.gateway.ts` tắt 5 luật ESLint và dùng `console.log` thay `Logger`~~ — đã bật lại hết, đổi sang `Logger`, khai kiểu payload JWT ([done/backend/chat.md](../../progress/done/backend/chat.md)) | — | — |
| `ENG-005` | `chat.service.ts` tắt 4 luật `no-unsafe-*` ở đầu file | che lỗi kiểu ở toàn bộ service | bật lại sau khi khai kiểu cho `req.user` |
| `ENG-005` | `handleConnection` bắt lỗi bằng `catch {}` rỗng rồi `disconnect()` | token hết hạn, thiếu `JWT_SECRET` hay sai chữ ký đều im lặng; không ai biết vì sao client bị ngắt | log lý do ở mức `warn`, không ghi token |
| `ENG-003` | Đã có unit test `chat.service.spec.ts` (11 test); còn thiếu test tích hợp cho `ChatGateway` | luồng Socket.io chưa có test tự động | viết test gateway/tích hợp theo mục 14 (phần còn lại của `ENG-003`) |
| — | `canAccessConversation` và `saveMessage` trả 403 cho người ngoài nhưng `typing`, `stop_typing`, `leave_conversation` không kiểm quyền | người ngoài vẫn phát được chỉ báo gõ vào room nếu biết `conversationId` | kiểm `canAccessConversation` ở mọi sự kiện có `conversationId` |
| — | `typing` phát `{ userId }` nhưng `useSocket.ts` đọc `{ conversationId }` | chỉ báo "đang gõ" không chạy đúng | thống nhất payload hai phía |
| — | `useSocket.ts` không lắng nghe `user_stop_typing` và `notification_created`; `user_typing` tự tắt sau 2 giây cứng (`setTimeout` 2000) | chỉ báo gõ sai và sót tín hiệu thông báo mới | nghe đủ sự kiện, bỏ hẹn giờ phía client |
| — | `ChatService.getConversations`, `getUnreadSummary` chạy `count` trong vòng lặp | chậm khi một người có nhiều hội thoại | gộp bằng `groupBy` trên `sentAt`/`lastReadAt` |
| — | `chat.store.ts` có `unreadCount`, `incrementUnread`, `resetUnread` nhưng không được gọi; số chưa đọc thật nằm ở `notification.store.ts` | mã chết gây nhầm nơi giữ sự thật | xoá ba mục đó hoặc chuyển hẳn vào `chat.store` |
| — | `getOrCreateConversation` không bắt lỗi vi phạm `@@unique` khi hai request đồng thời | người dùng thấy lỗi 500 thay vì hội thoại có sẵn | bắt `P2002` rồi `findUnique` lại |
| — | `saveMessage` tạo thông báo được tính vào thời gian phản hồi; lỗi tạo thông báo làm cả tin nhắn không gửi | gửi tin phụ thuộc module khác | tạo thông báo không chờ, lỗi không chặn |
| — | `limit`/`page` của `GET .../messages` không qua DTO, không khai kiểu | `limit=100000` đọc hết hội thoại; giá trị lạ thành `NaN` | thêm DTO `@IsInt @Min @Max` |
| — | `markConversationAsRead` dùng `new Date()`; `getMessages` đọc xong mới đánh dấu | tin đến giữa hai bước bị tính là đã đọc | đánh dấu bằng `max(sentAt)` của trang vừa đọc |
| — | Phần tử trình duyệt `?conversationId=` không kiểm người dùng có thuộc hội thoại | hiển thị khung chat rỗng thay vì báo lỗi | dựa vào lỗi 403 của `getMessages` |
| — | Chạy nhiều bản backend thì `connectedUsers` không chia sẻ | tin chỉ tới người nhận ở cùng tiến trình | `LC-004` đã chốt (`ADR-017`): Socket.io Redis adapter khi chạy đa tiến trình |

---

# 14. Kiểm thử

Backend hiện có 23 bộ unit test (158 test, gồm `chat.service.spec.ts` với 11 test cho `getOrCreateConversation`, `canAccessConversation`, `saveMessage`, `getUnreadSummary`) và 10 test E2E API ở `backend/test/app.e2e-spec.ts`; `frontend/` có Playwright (`WEB-003`). Phần test tích hợp cho `ChatGateway` còn lại theo dõi ở `ENG-003` ([ADR-016](../../architecture/decisions.md)). Danh sách cần viết:

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-CHAT-001` | Chủ phòng gọi `POST /chat/conversations` với phòng của mình → 403 | đơn vị | chưa |
| `AC-CHAT-002` | Gọi `POST /chat/conversations` hai lần cùng phòng → cùng một `id`, không tạo thêm dòng | tích hợp | chưa |
| `AC-CHAT-003` | Người ngoài `GET /chat/conversations/:id/messages` → 403; `join_conversation` trả `success: false` | đơn vị | chưa |
| `AC-CHAT-004` | Hai request tạo hội thoại đồng thời → chỉ một hội thoại, request thứ hai trả hội thoại có sẵn (không 500) | tích hợp | chưa |
| `AC-CHAT-005` | Socket không có token hoặc token sai → bị ngắt, không nhận `online_users` | tích hợp | chưa |
| `AC-CHAT-006` | Người nhận có hai tab: một `send_message` → cả hai socket nhận `new_message` đúng một lần theo `id` | tích hợp | chưa |
| `AC-CHAT-007` | `chatUnreadCount` + `notificationUnreadCount` tính theo `BR-CHAT-007`, không đếm trùng `NEW_MESSAGE` | đơn vị | chưa |
| `AC-CHAT-008` | Người ngoài `emit typing` vào hội thoại không thuộc về mình → bị từ chối | tích hợp | chưa (hiện chưa chặn) |
| `AC-CHAT-009` | Đọc trang tin nhắn đánh dấu `lastReadAt` đúng số tin đã trả, không nuốt tin đến muộn hơn | đơn vị | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-CHAT-001` | `BR-CHAT-001`, `BR-CHAT-002`, `BR-CHAT-008` | `AC-CHAT-001`, `AC-CHAT-002`, `AC-CHAT-004` | `ADR-007` | `ENG-003` |
| `FR-CHAT-002` | `BR-CHAT-007` | `AC-CHAT-007` | — | N+1 ở mục 12 |
| `FR-CHAT-003`, `FR-CHAT-006` | `BR-CHAT-003`, `BR-CHAT-007` | `AC-CHAT-003`, `AC-CHAT-009` | — | `limit` không DTO |
| `FR-CHAT-004`, `FR-CHAT-005` | `BR-CHAT-003`, `BR-CHAT-005`, `BR-CHAT-006` | `AC-CHAT-006` | `ADR-008` | `ENG-005` |
| `FR-CHAT-007`, `FR-CHAT-010` | `BR-CHAT-006` | `AC-CHAT-007` | — | N+1 ở mục 12 |
| `FR-CHAT-008`, `FR-CHAT-009` | không có mã (mục 7 ghi chú) | `AC-CHAT-008` | `LC-004` (`ADR-017`) | payload lệch hai phía |
| `FR-CHAT-011` | `BR-CHAT-003`, `BR-CHAT-004` | `AC-CHAT-003`, `AC-CHAT-005` | `ADR-008` | `catch {}` im lặng, `PIT-404` |
| `FR-CHAT-012` | — | — | — | — |

Đếm: 12 tính năng, 8 mã BR, 9 mã AC, 1 mã SCR, 13 sự kiện Socket.io.
