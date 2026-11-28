# AGENTS.md — frontend (`frontend/`)

Luật chung ở [AGENTS.md](../AGENTS.md) gốc; file này chỉ thêm phần riêng của web. Áp dụng cả khi sửa `frontend/src/`, `frontend/next.config.ts`, `frontend/eslint.config.mjs`.

## Đọc trước (theo thứ tự)

1. [docs/progress/todo/frontend.md](../docs/progress/todo/frontend.md): việc đang ưu tiên, việc agent khác đang làm.
2. [docs/frontend/conventions.md](../docs/frontend/conventions.md): thư mục, tên, token, dữ liệu, tiếp cận.
3. [docs/frontend/screen-map.md](../docs/frontend/screen-map.md): mã `SCR-<MODULE>-NN` theo route.
4. Lỗi hay gặp: [docs/pitfalls/frontend.md](../docs/pitfalls/frontend.md), [docs/pitfalls/business.md](../docs/pitfalls/business.md).

Phạm vi sửa: được sửa `frontend/src/`, cấu hình nêu trên. Không sửa `frontend/.env.local`, `frontend/.agents/` (skill dùng chung), `backend/`; muốn đổi `docs/architecture/`, `docs/conventions/` thì ghi đề xuất vào [docs/progress/pending/tech.md](../docs/progress/pending/tech.md).

## Luật cứng
<!-- start:hard-rules -->

- Route trong `src/app` theo cây đã chốt: `(auth)/login|register|forgot-password`, `(main)/` (trang chủ), `rooms`, `rooms/[id]`, `post`, `post/[id]`, `chat`, `dashboard`, `profile`, `(admin)/admin/{dashboard,users,rooms,reviews,reports}`. Màn mới phải có mã `SCR-<MODULE>-NN` trong `screen-map.md` trước khi code.
- Đầu file màn (page/layout) có `// SCR:<MODULE>-NN` và `// REQ: <BR/FR/ADR liên quan>`; file component kebab-case (`room-card.tsx`), component export PascalCase (`RoomCard`).
- Dữ liệu chỉ qua `src/lib/api/*.api.ts` (axios ở `src/lib/axios.ts`) + TanStack Query; không `fetch` thẳng trong component, danh mục tìm kiếm tĩnh đặt ở `src/lib/catalog/`.
- Không nghiệp vụ ở web: không tự tính giá, cọc, tổng chi phí thuê, phí điện nước, điểm gian lận; backend trả số đã tính.
- Tiền hiển thị qua `formatMoney` (`src/lib/money-format.ts`, nhận chuỗi thập phân); ngày/giờ qua `src/lib/time-format.ts`; không `new Intl.*`/`toLocaleString` rải trong component.
- State dùng chung ở `src/stores/` (Zustand); state cục bộ giữ trong component.
- Màu, cỡ chữ, khoảng cách, bo góc chỉ qua lớp Tailwind + token shadcn trong `src/app/globals.css`; không mã màu viết cứng, không `style=` (ngoại lệ có lý do ghi comment).
- Component shadcn ở `src/components/ui/` không sửa tay (trừ khi cập nhật từ shadcn); wrapper riêng đặt ở `src/components/<nhóm>/`.
- Agent giao diện không sửa `backend/`; cần đổi API thì ghi việc `ENG-NNN` cho backend.
<!-- end:hard-rules -->

## File đang vượt trần (không thêm code mới)

| File (`frontend/`) | Dòng | Việc tách |
|---|---|---|
| `src/app/(main)/post/page.tsx` | 1.075 | `WEB-002` |
| `src/app/(main)/post/[id]/page.tsx` | 888 | `WEB-002` |
| `src/app/(main)/rooms/[id]/page.tsx` | 846 | `WEB-002` |
| `src/app/(main)/chat/page.tsx`, `src/components/layouts/header.tsx` | 575, 525 | `WEB-002` |

Tách theo `_components/` của route hoặc `src/components/<nhóm>/`; không thêm dòng vào file gốc.

## Lệnh (chạy trong `frontend/`)

```powershell
npm run dev                            # next dev, cổng 3000
npm run build                          # next build
npm run lint                           # eslint
```

Chưa có typecheck riêng (`tsc --noEmit`), test unit, E2E, kiểm chữ viết cứng: `WEB-003` (typecheck + Playwright), `WEB-001` (tách nhãn tiếng Việt ra `src/lib/messages/`; chưa cài `next-intl` theo `LC-005`).

## Bẫy hay gặp

- `src/lib/axios.ts`, `src/lib/api/*.api.ts` tắt `no-explicit-any`/`no-unsafe-*`: không chép mẫu; kiểu DTO lấy từ `src/types/index.ts` (hoặc `packages/` khi có).
- Chữ tiếng Việt đang viết cứng trong component: sửa màn nào thì chuyển chuỗi của màn đó ra hằng/nhãn, không thêm chuỗi mới viết cứng.
- Next.js 16 khác bản cũ (`params` là Promise): đọc `node_modules/next/dist/docs/` trước khi dùng API Next lạ.

## Báo xong

1. `npm run build` và `npm run lint` đạt.
2. Mở trang đã sửa trên `npm run dev`, kiểm trạng thái đã đăng nhập và chưa đăng nhập; nói rõ đã xem route nào.
3. Cập nhật `docs/frontend/screen-map.md` và `docs/progress/done/frontend/<module>.md`.
