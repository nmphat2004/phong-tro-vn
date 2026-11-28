# Quy ước đặt tên

Tên thư mục, tên file, tên trong code và CSDL viết tiếng Anh; nội dung tài liệu và chữ hiển thị cho người dùng viết tiếng Việt có dấu. Mã truy vết (`BR`, `AC`, `SCR`, `FR`, `ADR`) ở [docs-rules.md](docs-rules.md) mục 3.

## 1. Tài liệu

- Tên thư mục và tên file: tiếng Anh, chữ thường, nối bằng gạch ngang (kebab-case), đuôi `.md`. Ví dụ `coding-rules.md`, `system-overview.md`. Không dùng tiếng Việt không dấu cho tên file.
- Nội dung: tiếng Việt có dấu, câu ngắn, bảng khi liệt kê, mỗi khẳng định kèm link tương đối và mã (`ADR-…`, `BR-…`) khi có.

| Loại | Đường dẫn | Ví dụ |
|---|---|---|
| Quy ước | `docs/conventions/<chủ-đề>.md` | `docs/conventions/git.md` |
| Kiến trúc xuyên suốt | `docs/architecture/<chủ-đề>.md` | `docs/architecture/data-model.md` |
| Miền của một module | `docs/domains/<module>/domain.md` | `docs/domains/rooms/domain.md` |
| Giao diện | `docs/frontend/<chủ-đề>.md` | `docs/frontend/screen-map.md` |
| Sổ lỗi | `docs/pitfalls/<khu-vực>.md` | `docs/pitfalls/backend.md` |
| Mẫu tài liệu | `docs/templates/<loại>-template.md` | `docs/templates/domain-template.md` |
| Đề xuất | `docs/proposals/<chủ-đề>.md` | `docs/proposals/features-roadmap.md` |
| Tệp khởi động phiên | `docs/agent-start/<khu-vực>.md` (`api`, `web`) | `docs/agent-start/api.md` |

Ghi chú: mọi đường dẫn tài liệu dưới `docs/` (`tech-stack.md`, `business-rules.md`, `progress/`, `pitfalls/`, `frontend/`, `domains/`) do đợt viết tài liệu kế tiếp tạo; luật trong file này trỏ tới chúng với tên đã chốt.

- `<module>` của `docs/domains/` là tên thư mục backend, chữ thường: `auth`, `users`, `rooms`, `reviews`, `chat`, `notifications`, `upload`, `fraud`, `analytics`, `recommendation`, `admin`.

## 2. Code

| Đối tượng | Quy ước | Ví dụ |
|---|---|---|
| Thư mục module backend | `backend/src/<module>/`, chữ thường, số ít | `backend/src/rooms/` |
| File trong module backend | `<module>.<vai-trò>.ts` theo vai trò | `rooms.service.ts`, `rooms.controller.ts`, `room.mapper.ts` |
| File phụ của module | `<chủ-đề>.<vai-trò>.ts`, chủ đề là danh từ số ít | `rooms/geocoding.service.ts` |
| DTO | `dto/<hành-động>-<thực-thể>.dto.ts` | `dto/create-room.dto.ts`, `dto/search-room.dto.ts` |
| Kiểu, interface | `PascalCase`, không tiền tố `I` | `RoomSummary`, `PriceEstimate` |
| Hàm, biến | `camelCase`, động từ trước | `findPublishedRooms`, `estimatePrice` |
| Hằng số | `SCREAMING_SNAKE_CASE` | `MAX_ROOM_IMAGES` |
| Enum | `PascalCase`, thành viên `SCREAMING_SNAKE_CASE` | `RoomStatus.AVAILABLE` |
| Test backend | `*.spec.ts` cạnh file, e2e ở `backend/test/*.e2e-spec.ts` | `rooms.service.spec.ts` |
| Route Next.js | thư mục tiếng Anh theo cây đã chốt, tham số `[id]` | `src/app/(main)/rooms/[id]/page.tsx` |
| File component web | kebab-case, một component một file | `components/room/room-card.tsx` |
| Tên component | PascalCase theo tên file | `RoomCard`, `PriceTag` |
| Store Zustand | `src/stores/<chủ-đề>.store.ts`, export `use<ChủĐề>Store` | `auth.store.ts` → `useAuthStore` |
| Hàm API web | `src/lib/api/<module>.api.ts`, export `getX`, `createX` | `room.api.ts` → `getRooms` |
| Hook | `src/hooks/use<ChủĐề>.ts` | `useSocket.ts` |
| Gói dùng chung | `packages/@phongtro/<tên>`, chữ thường kebab-case | `packages/@phongtro/shared-types` |

## 3. CSDL (Prisma)

| Đối tượng | Quy ước | Ví dụ |
|---|---|---|
| Model | `PascalCase`, số ít | `Room`, `Review`, `PasswordResetCode` |
| Bảng (`@@map`) | `snake_case`, số nhiều | `@@map("rooms")`, `@@map("password_reset_codes")` |
| Cột | `camelCase` trong Prisma; DB lấy theo tên Prisma trừ khi có `@map` | `electricityCost`, `createdAt` |
| Khóa chính | `id` (String uuid) | `id String @id @default(uuid())` |
| Khóa ngoại | `<thực thể>Id` | `ownerId`, `roomId`, `userId` |
| Tiền, cọc | `Decimal` | `price Decimal`, `deposit Decimal` |
| Thời gian | `DateTime`, đuôi `At` | `createdAt`, `updatedAt`, `expiresAt` |
| Cờ xóa mềm | `isDeleted` | `isDeleted Boolean @default(false)` |
| Trạng thái | enum `PascalCase` | `RoomStatus.AVAILABLE` |
| Migration | `<yyyyMMddHHmmss>_<hành-động-snake>` do Prisma sinh, phần tên do người đặt | `20260911000000_add_unique_review_per_user_room` |
| Khóa Redis / cache | `<module>:<thực-thể>:<khóa>` chữ thường | `rooms:detail:<id>` |

## 4. Chữ hiển thị và mã module

- Chữ hiển thị: tiếng Việt có dấu, câu ngắn ("/tháng", "Còn trống"). Không chép chữ từ màn hình này sang màn khác, dùng hằng chung ([../frontend/conventions.md](../frontend/conventions.md)).
- Mã `<MODULE>` viết hoa, viết tắt cố định: `AUTH`, `USER`, `ROOM`, `REVIEW`, `CHAT`, `NOTIFY`, `UPLOAD`, `FRAUD`, `ANALYTICS`, `RECO`, `ADMIN`; nhóm xuyên module `MONEY`, `LEASE`, `DATA`, `PRICE`, `TRUST`, `SEARCH`.
- Mã việc: `ENG-NNN` (kỹ thuật), `WEB-NNN` (giao diện), `DOC-NNN` (tài liệu), `PIT-NNN` (lỗi trong sổ lỗi). Lấy số kế tiếp lớn nhất đang có.

## 5. Nhánh, commit, biến môi trường

- Nhánh: `feat/<slug>`, `fix/<slug>`, `docs/<slug>`, `chore/<slug>`; có mã việc thì đặt sau loại: `feat/ENG-001-split-rooms-service`.
- Commit: `<loại>(<khu vực>/<module>): <mã việc nếu có> <tóm tắt>`; chi tiết ở [git.md](git.md).
- Biến môi trường: `SCREAMING_SNAKE_CASE`; biến dùng ở web và buộc phải lộ ra trình duyệt có tiền tố `NEXT_PUBLIC_`. Không đặt tên biến chung chung (`SECRET`, `API_URL`) khi chưa nói phạm vi.
