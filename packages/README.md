# `packages/` — gói dùng chung (khung)

> **Tóm tắt:** Thư mục này chưa có mã. Đây là kế hoạch tách dần phần dùng chung giữa `frontend/` và `backend/`: kiểu DTO, enum, hằng số nghiệp vụ, hàm tiền. Chưa có workspace, chưa có `package.json`.
> **Đọc khi:** Định tạo gói dùng chung, hoặc cần biết vì sao `packages/` còn rỗng.
> **Không cần đọc nếu:** Chỉ sửa `frontend/` hoặc `backend/`.

Luật của khu vực ở [AGENTS.md](AGENTS.md). Quyết định nền ở [ADR-001](../docs/architecture/decisions.md) (giữ `frontend/` + `backend/`, thêm `packages/` dần) và ADR-006 (giữ `npm` ở hai app tới khi chốt `LC-002`). Việc mở gói đầu tiên là `ENG-008` trong [todo/backend.md](../docs/progress/todo/backend.md).

## Vì sao chưa có gì

Hai app đang chạy bằng `npm`, mỗi app một `package.json` và lockfile riêng. Dựng `pnpm` workspace lúc này tạo lockfile thứ ba, dễ làm lệch bản cài. Chưa có nhu cầu chia sẻ nào bị chặn: kiểu DTO đang chép tay giữa hai bên, chấp nhận được ở quy mô hiện tại.

Chỉ mở gói khi **cùng một kiểu hoặc cùng một hàm** bị sửa từ hai phía trong cùng một tuần, hoặc khi lệch kiểu đã gây lỗi thật.

## Kế hoạch tạo gói (theo thứ tự)

| Thứ tự | Gói | Nội dung | Điều kiện mở |
|---|---|---|---|
| 1 | `packages/shared-types` | Enum `Role`, `RoomStatus`; kiểu phản hồi `Room`, `Review`, `Conversation`; kiểu DTO dùng ở cả hai bên | Sau `ENG-004` (kiểu tiền phải chốt trước, `LC-006`) |
| 2 | `packages/money` | Hàm cộng/trừ/làm tròn tiền trên chuỗi thập phân, kèm test | Khi làm `FR-MONEY-001` (tổng chi phí tháng) |
| 3 | `packages/config` | `tsconfig` và cấu hình ESLint dùng chung | Sau khi có gói 1 chạy ổn |

Không tạo gói `utils`, `common`, `helpers`: tên đó không nói được trách nhiệm và sẽ phình.

## Các bước mở gói đầu tiên

1. Hỏi chủ dự án, chốt `LC-002` (giữ `npm` hay chuyển `pnpm` workspace).
2. Tạo `packages/shared-types/package.json` tên `@phongtro/shared-types`, phiên bản ghim chính xác, `private: true`.
3. Chép **một** kiểu đang trùng thật (đề xuất `RoomStatus`) sang gói, sửa cả hai app dùng gói, chạy build hai app.
4. Chỉ khi bước 3 đạt mới chuyển kiểu tiếp theo; mỗi lần một kiểu, một commit.
5. Ghi một dòng vào [docs/tech-stack.md](../docs/tech-stack.md) và mục done `docs/progress/done/docs/packages.md`.

## Điều không làm

- Không đặt component React, code Nest, truy vấn Prisma, hay `@prisma/client` trong `packages/`.
- Không để gói import ngược vào `frontend/src` hay `backend/src`.
- Không sao chép nguyên `schema.prisma` sang đây; kiểu sinh từ Prisma thuộc về `backend/`.
