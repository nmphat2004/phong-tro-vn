# Đã làm — backend — recommendation (ghép ở ghép)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Socket realtime cho chat ở ghép (`ENG-036`)

- Việc: thay polling 10 giây của chat ở ghép bằng Socket.io trên namespace riêng `roommates` (`RoommateChatGateway`); kiểm quyền join ở tầng CSDL, phát `roommate_message` sau khi ghi CSDL và `roommate_read` khi đánh dấu đọc. Web dùng `useRoommateSocket` (giữ polling 60 giây làm lưới an toàn).
- Mã: `ENG-036`, `BR-REC-001`, `BR-DATA-010`, `SCR-REC-03`
- File: `backend/src/recommendation/{recommendation.module.ts,roommate-chat.gateway.ts,roommate.controller.ts}`, `frontend/src/hooks/useRoommateSocket.ts`, `frontend/src/components/room/roommate-chat-panel.tsx`, `frontend/src/lib/api/room.api.ts`
- Kiểm: theo commit gốc: `tsc`, `eslint src --max-warnings=0`, `npm test` 828, `test:e2e` 138/138, `nest build`, web lint/unit/build đạt; đã kiểm socket thật 2 client (801 ms)
- Commit: `c9a4b31` (bổ sung mục `done/` vì commit gốc chưa ghi)

### Trò chuyện giữa hai người đã ghép ở ghép (`ENG-036`)

- Việc: `expressInterest()` trả `matched: true` khi cả hai cùng quan tâm, và comment ghi "giờ mới được xem hồ sơ nhau và **mở chat**" — nhưng **không có gì mở chat**. Hai người ghép được vẫn không có cách nào nói chuyện trong hệ thống, nên bước cuối của tính năng ghép ở ghép không tồn tại.
- **Vì sao bảng riêng, không dùng `Conversation`:** bảng đó **bắt buộc** có `roomId` vì nó là "người thuê hỏi về một tin". Hai người ghép ở ghép không có tin nào làm chủ đề; nhét họ vào một phòng bất kỳ là nói sai nghiệp vụ, còn làm `roomId` nullable thì mọi chỗ đang đọc `conversation.room` phải xử lý thêm một trường hợp không có thật. (Đã hỏi và được chốt phương án bảng riêng.)
  - `roommate_conversations`: `pairKey` = hai `userId` **sắp xếp tăng dần** nối `:`, UNIQUE. Nhờ vậy một cặp chỉ có **một** cuộc dù ai mở trước; thiếu nó thì hai người tạo hai cuộc song song và mỗi người chỉ thấy một nửa câu chuyện.
  - `CHECK (userAId <> userBId)` chặn ở CSDL, không chỉ ở code — mọi đường ghi đều phải tuân, kể cả sửa tay.
  - `openRoommateConversation()` dùng `upsert` theo `pairKey` nên **idempotent**.
  - `assertMatched()` kiểm **cả hai chiều** trước khi cho mở/gửi (`BR-REC-001`): không có bước này thì đây thành kênh nhắn tin cho người lạ.
  - `listRoommateMessages()` dùng `cursor` chứ không `skip`: tin mới đến liên tục, `skip` sẽ nhảy lặp tin.
- Thêm `matched` vào `RoommateSuggestion`: web cần biết để **chỉ** hiện nút "Nhắn tin" cho người đã ghép — hiện cho người chưa ghép là hứa một việc sẽ bị từ chối.
- Web: `RoommateChatPanel` trong `/roommates` (không dùng socket — việc dùng ngắn, tải lại mỗi 10 giây là đủ).
- Mã: `ENG-036`, `FR-REC-007`, `BR-REC-001`, `BR-DATA-010`; `AC-ROOMMATE-040…051`
- File: `backend/src/recommendation/{roommate-chat.ts,roommate-chat.spec.ts,roommate.ts,roommate.controller.ts}`, `backend/prisma/migrations/20261130000022_add_roommate_chat/migration.sql`, `frontend/src/components/room/{roommate-chat-panel.tsx,roommate-finder.tsx}`, `frontend/src/lib/{api/room.api.ts,messages/{roommate,roommate-chat}.ts}`
- Kiểm: `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **760 test** đạt; `npm run test:e2e` **136/136** đạt; `npx nest build` đạt; `npx prisma migrate status` up to date. Web: `tsc` đạt, lint 0 lỗi, build đạt, E2E 17/17. **Kiểm thật bằng API**: hai tài khoản quan tâm hai chiều → `matched: true` → tạo cuộc → gửi tin → người kia đọc được. Đã mở `/roommates` trên dev: nút "Nhắn tin" hiện, bấm mở khung chat có tin sẵn.
- Commit: `feat(recommendation): trò chuyện giữa hai người đã ghép`
- Còn lại: chat ở ghép chưa dùng socket nên tin đến trễ tối đa 10 giây; chưa có thông báo "có tin mới"; chưa đánh dấu đã đọc

### Lọc gợi ý theo giới tính (`FR-REC-007`)

- Việc: comment trong `matchScore()` ghi rõ "giới tính chỉ dùng để **lọc** khi người dùng chọn (chưa làm)" — và nó **chưa được làm**, nên nhiều bạn nữ không muốn ở ghép với nam chỉ còn cách tự dò từng hồ sơ.
  - `GET /roommates/suggestions?sameGenderOnly=true` lọc `gender = giới của tôi` **ở tầng CSDL**. Quan trọng: lọc trong bộ nhớ sau `take: 100` sẽ ăn vào suất và đẩy người hợp lệ ra ngoài — cùng lý do đã áp cho bộ lọc chặn.
  - **Mặc định TẮT**: áp đặt "phải cùng giới" là quyết định thay người dùng. Vẫn **không** cho điểm giới tính trong `matchScore()` — đây là lựa chọn an toàn, không phải thẩm mỹ của máy.
  - Web: checkbox "Chỉ gợi ý người cùng giới với tôi" cạnh tiêu đề danh sách, mặc định không tick; đổi thì `queryKey` đổi nên danh sách tải lại.
- Mã: `FR-REC-007`; `BR-REC-001`, `BR-DATA-010`; `AC-ROOMMATE-031/032`; `SCR-REC-03`
- File: `backend/src/recommendation/{roommate.ts,roommate.controller.ts,roommate.spec.ts}`, `frontend/src/lib/api/room.api.ts`, `frontend/src/lib/messages/roommate.ts`, `frontend/src/components/room/roommate-finder.tsx`
- Kiểm: `npx tsc --noEmit` đạt (hai app); `npx eslint src --max-warnings=0` đạt; `npm run lint` 0 lỗi; `npm test` **694 test** đạt; `npm run test:e2e` backend **113/113**, web **17/17** đạt; build hai app đạt. Đã mở `/roommates` trên `npm run dev` bằng tài khoản có hồ sơ: checkbox hiện, mặc định **không** tick, tick được.
- Commit: `feat(recommendation): lọc gợi ý ở ghép theo giới tính`
- Còn lại: `OTHER` khớp với `OTHER` — chưa có lựa chọn "không quan tâm giới" cho người chọn `OTHER` mà vẫn muốn lọc; chưa nối chat sau khi cả hai quan tâm.

### Chặn người dùng, tách cờ khoá tài khoản (`BR-REC-002`)

- Việc: `BR-REC-002` ("không gợi ý người đã bị chặn hoặc bị khoá") trước đây chỉ là ghi chú trong code vì schema chưa có chỗ lưu. Nay đã có đủ.
  - Bảng **`user_blocks`** (`blockerId`, `blockedId`, `reason`, UQ cặp) + cột **`users.bannedAt`/`banReason`**. Migration `20261129000018` **viết tay**: `prisma migrate dev` định sinh thêm ba thay đổi có hại không liên quan — xoá `roommate_profiles.id` (mất dữ liệu), đổi mọi cột tiền về `DECIMAL(65,30)` (đảo ngược `API-004`), tạo lại index đã tồn tại (lỗi 42P07).
  - Tách `bannedAt` khỏi `isDeleted`: trước đây nút Ban của admin ghi `isDeleted`, nên một cột mang hai nghĩa ("người dùng tự xoá" và "admin khoá") — không phân biệt được để hiện thông báo đúng, và `BR-DATA-002` (giữ 12 tháng) không áp riêng được. Nay `toggleUserBan` ghi `bannedAt`, `login` từ chối **cả hai** trạng thái.
  - `blockedUserIds()` gom **cả hai chiều** chặn. Lọc một chiều là lỗi dễ mắc nhất: B vẫn thấy A trong danh sách của B, và A vẫn thấy B — tức là chặn vô nghĩa trên đúng cái màn cần nó. Gợi ý lọc ở **tầng CSDL** (`userId: { not, notIn }`, `user: { isDeleted: false, bannedAt: null }`), không lọc sau khi lấy — lọc sau thì người bị chặn vẫn chiếm suất trong `take: 100`.
  - API: `GET /roommates/blocks`, `POST /roommates/blocks`, `DELETE /roommates/blocks/:blockedId`. Bấm chặn hai lần là vô hại (upsert + unique ở CSDL), không ném P2002 cho người dùng. `listMyBlocks` chỉ trả chiều **tôi** chặn — không lộ ai đã chặn tôi.
- Mã: `BR-REC-002`; `BR-REC-001`, `BR-DATA-002`, `BR-ADMIN-002`; `AC-REC-010…016`, `AC-ROOMMATE-030`, `AC-ADMIN-010/011`
- File: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261129000018_add_user_blocks_and_ban_fields/migration.sql`, `backend/src/recommendation/{roommate-block.ts,roommate-block.spec.ts,roommate.ts,roommate.controller.ts}`, `backend/src/admin/admin.service.ts`, `backend/src/auth/auth.service.ts`
- Kiểm: `npx prisma migrate deploy` áp migration thứ 38 đạt; `npx prisma validate` + `generate` đạt; `npx tsc --noEmit` đạt; `npx eslint src --max-warnings=0` đạt; `npm test` **55 suite / 658 test** đạt; `npm run test:e2e` **103/103** đạt; `npx nest build` đạt
- Commit: `feat(fraud): chấm gian lận cho hỏi đáp, nối tín hiệu EXIF, thêm chặn người dùng`
- Còn lại: (1) `ENG-040` — JWT không kiểm trạng thái tài khoản nên người **vừa bị khoá** vẫn dùng được token cũ tới khi hết hạn; (2) chưa có nút chặn/bỏ chặn trên web; (3) chưa lọc giới tính trong gợi ý.

### Ghép người ở ghép, không lộ dữ liệu nhạy cảm (DeepSeek Harness)

- Việc: `FR-REC-007` / `ENG-036`. **Bài toán:** sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là nguồn **gian lận và tranh chấp** lớn. Đã thêm `roommate_profiles` + `roommate_interests`, API `GET/PUT /roommates/profile`, `GET /roommates/suggestions`, `POST /roommates/interest`, `GET /roommates/interest/:otherId` và trang `/roommates` (`SCR-REC-03`).
- **`BR-DATA-010` — luật dễ vi phạm nhất:** giới tính, giờ giấc, thú nuôi, hút thuốc là **dữ liệu nhạy cảm**, chỉ dùng để ghép, **không trả ra ngoài**. `toSuggestion()` **không spread** hồ sơ người khác — chỉ trả `matchScore`, `reasons` (nhãn chung như "Cùng nhịp sinh hoạt"), quận chung và khoảng ngân sách chung. Có test khẳng định object gợi ý **không có** 4 trường nhạy cảm.
- **`BR-REC-001`:** toàn bộ sau `JwtGuard`; `expressInterest` chỉ trả `matched: true` khi **cả hai chiều** đều có bản ghi. Một chiều thì người kia không biết gì — tránh quấy rối và tránh lộ hồ sơ.
- **Quyết định về công thức:** cố ý **không cho điểm cho giới tính**. Gợi ý "cùng giới" là áp đặt gu ở ghép, trong khi nhu cầu người dùng khác nhau. Giới tính chỉ nên dùng để **lọc** khi người dùng chọn (chưa làm), không dùng để chấm điểm.
- Trọng số: nhịp sinh hoạt 35 (quan trọng nhất khi ở chung), thú nuôi 20, hút thuốc 20 (cả hai không thoả hiệp được), quận chung 15, ngân sách chồng nhau 10.
- Trả `NotFoundException` cho cả trường hợp hồ sơ bị ẩn — **không tiết lộ** người đó có tồn tại hay không.
- Mã: `FR-REC-007`, `ENG-036`; `BR-REC-001`, `BR-REC-002` (một phần), `BR-DATA-010`, `AC-ROOMMATE-001…006`
- File: `backend/prisma/schema.prisma`, migration `20261129000016_add_roommate_matching`, `backend/src/recommendation/{roommate.ts,roommate.spec.ts,roommate.controller.ts,recommendation.module.ts}`, `frontend/src/app/(main)/roommates/page.tsx`, `frontend/src/components/room/roommate-finder.tsx`, `frontend/src/lib/messages/roommate.ts`
- Kiểm: migrate 36/36 áp Supabase; `npx jest src/recommendation/roommate` **25/25**; `npm test` 49 suite / **590 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- Còn lại: (1) **`BR-REC-002` chưa làm đủ** — schema **chưa có** model chặn người dùng và cột khoá tài khoản, nên chưa lọc được người đã chặn/bị khoá; đã ghi chú ngay trong code, **không im lặng bỏ qua luật**; (2) chưa có **lọc theo giới tính** (người dùng có nhu cầu ở ghép cùng giới); (3) chat giữa hai người đã ghép **chưa nối** — `matched: true` nhưng chưa tạo `Conversation`; (4) quận nhập tay dạng khoá `quan-1`, chưa có bộ chọn; (5) chưa có E2E.
