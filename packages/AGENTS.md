# AGENTS.md — gói dùng chung (`packages/`)

Luật chung ở [AGENTS.md](../AGENTS.md) gốc. Thư mục này chưa có mã: kế hoạch chuyển dần ở [docs/architecture/decisions.md](../docs/architecture/decisions.md) (`ADR-001`, `ADR-006`), [README.md](README.md) và [docs/progress/todo/](../docs/progress/todo/README.md) (`ENG-008`).

## Mục đích

Chia sẻ giữa `frontend/` và `backend/` những thứ thật sự trùng: kiểu DTO, enum trạng thái (`RoomStatus`, `Role`), hằng số nghiệp vụ, hàm tiền thuần. **Không** đặt component React, code Nest, hay truy vấn Prisma ở đây.

## Luật cứng
<!-- start:hard-rules -->

- Một gói một trách nhiệm, tên `@phongtro/<tên>` (kebab-case): `@phongtro/shared-types`, `@phongtro/money`. Không tạo gói `utils`, `common`, `helpers`.
- Gói chỉ chứa code thuần TypeScript: không import `backend/src`, `frontend/src`, `react`, `@nestjs/*`, `@prisma/client`. Kiểm bằng việc gói chỉ khai `dependencies` tối thiểu.
- Kiểu DTO ở đây phải khớp DTO `class-validator` của backend; đổi một bên thì sửa cả hai trong cùng commit, hoặc ghi `ENG-NNN`.
- Hàm tiền dùng chuỗi thập phân hoặc `bigint` đơn vị đồng, không dùng `number` cho tiền; có test cho làm tròn và tổng.
- Mỗi gói có `package.json` riêng với phiên bản ghim chính xác; chưa dựng workspace `pnpm` cho tới khi người dùng chốt (ADR-006 giữ `npm` ở hai app).
<!-- end:hard-rules -->

## Luật cứng phụ

- Thêm gói mới: hỏi người dùng, ghi một dòng vào [docs/tech-stack.md](../docs/tech-stack.md) và một mục ở `docs/architecture/decisions.md` nếu là quyết định kiến trúc.
- Test trong gói: `*.test.ts` cạnh file; tên test chứa mã `BR-…` khi luật đến từ [docs/business-rules.md](../docs/business-rules.md).

## Lệnh

Chưa có lệnh ở gốc `packages/` (chưa có workspace). Khi tạo gói đầu tiên, lệnh typecheck và test ghi trong `package.json` của gói đó; chạy `npm test` trong thư mục gói.

## Báo xong

1. Gói có typecheck và test đạt (lệnh trong `package.json` của gói; ghi rõ lệnh đã chạy).
2. Cập nhật dòng trạng thái gói trong [docs/tech-stack.md](../docs/tech-stack.md) và mục done ở `docs/progress/done/docs/packages.md`.
