# `packages/` — gói dùng chung

> **Tóm tắt:** Đã có gói đầu tiên `@phongtro/shared-types` (kiểu vai trò, trạng thái phòng, kiểu tiền, hàm kiểm/đọc tiền), liên kết bằng `"file:../packages/shared-types"` ở cả hai app. Chưa dựng workspace (`LC-002`/`ADR-006`).
> **Đọc khi:** Định thêm kiểu hoặc hàm dùng chung, hoặc cần biết vì sao hai app nhập `@phongtro/shared-types`.
> **Không cần đọc nếu:** Chỉ sửa `frontend/` hoặc `backend/` mà không chạm kiểu dùng chung.

Luật của khu vực ở [AGENTS.md](AGENTS.md). Quyết định nền ở [ADR-001](../docs/architecture/decisions.md) (giữ `frontend/` + `backend/`, thêm `packages/` dần) và ADR-006 (`LC-002` đã chốt: giữ `npm`, liên kết `packages/*` qua `file:` dependency). Việc mở gói đầu tiên là `ENG-008` trong [todo/backend.md](../docs/progress/todo/backend.md); ghi nhận ở [done/backend/db.md](../docs/progress/done/backend/db.md).

## Đã có gì

| Gói | Nội dung | Trạng thái |
|---|---|---|
| `shared-types` (`@phongtro/shared-types`) | `Role`, `RoomStatus` + mảng giá trị, `ROLE_LABELS`, `ROOM_STATUS_LABELS`, `isRole`, `isRoomStatus`; `ReportStatus`/`NotificationType` + nhãn (`API-002`); `MoneyString`, `RoomMoney`, `MONEY_DECIMAL_PATTERN`, `isMoneyString`, `moneyToStatNumber` | có, build + test đạt (26 test) |
| `money` (`@phongtro/money`) | `toDong`/`fromDong`/`sumMoney`/`subtractMoney`/`multiplyMoney`/`compareMoney`/`firstMonthTotal` — tính trên **bigint đồng**, làm tròn nửa lên (`BR-MONEY-006`), không dùng `number` | có, build + test đạt (22 test) |

Vẫn **chưa** tách: kiểu phản hồi `Room`/`Review`/`Conversation` (còn chép tay ở `frontend/src/types/index.ts`), hằng số nghiệp vụ.

## Kế hoạch tạo gói tiếp theo

| Thứ tự | Gói | Nội dung | Điều kiện mở |
|---|---|---|---|
| 1 | `shared-types` (mở rộng) | Kiểu phản hồi `Room`, `Review`, `Conversation`; kiểu DTO dùng ở cả hai bên | Khi sửa cùng một kiểu từ hai phía trong cùng tuần |
| 2 | ~~`packages/money`~~ | Đã tạo: cộng/trừ/nhân/so sánh/làm tròn trên `bigint` đồng + `firstMonthTotal` | Xong (`FR-MONEY-001`) |
| 3 | `packages/config` | `tsconfig` và cấu hình ESLint dùng chung | Sau khi `shared-types` chạy ổn định |

Không tạo gói `utils`, `common`, `helpers`: tên đó không nói được trách nhiệm và sẽ phình.

## Cách dùng

Hai app khai trong `package.json`:

```json
"@phongtro/money": "file:../packages/money",
"@phongtro/shared-types": "file:../packages/shared-types"
```

Sau khi sửa mã trong `packages/*/src`, phải **build lại** để `dist/` mới (hai app đọc `main`/`types` trong `dist`):

```powershell
cd packages\shared-types   # hoặc packages\money
& ..\..\backend\node_modules\.bin\tsc.cmd -p tsconfig.json   # gói chưa có TypeScript riêng
node dist/index.test.js
```

Gói cố ý không khai `typescript` hay framework test nào trong `dependencies`, nên build mượn `tsc` đã ghim ở `backend/` và test chạy bằng `node` trần.

## Điều không làm

- Không đặt component React, code Nest, truy vấn Prisma, hay `@prisma/client` trong `packages/`.
- Không để gói import ngược vào `frontend/src` hay `backend/src`.
- Không sao chép nguyên `schema.prisma` sang đây; kiểu sinh từ Prisma thuộc về `backend/`.
- Không dựng `pnpm` workspace (`ADR-006`).
