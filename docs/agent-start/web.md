# Khởi động nhanh — web (frontend/)

> Tệp này **sinh tự động** từ `AGENTS.md` gốc và `frontend/AGENTS.md` bằng
> `node tools/gen-agent-start.ts`. Không sửa tay: sửa file nguồn rồi chạy lại.
> Đọc khi mở phiên làm việc trong `frontend/`. Bản đầy đủ: [frontend/AGENTS.md](../../frontend/AGENTS.md).

**Stack:** Next.js 16 (App Router), React 19, TanStack Query, Zustand, Tailwind 4, shadcn/ui. Một backend, một frontend, không microservice ([ADR-001](../architecture/decisions.md)).

## Luật cứng chung

- **Giới hạn độ lớn và cách tách code** theo [docs/conventions/coding-rules.md](../conventions/coding-rules.md): file ≤ 500 dòng (test ≤ 800), hàm ≤ 60, component React ≤ 200, ≤ 5 tham số, lồng ≤ 4, dòng ≤ 100 ký tự (trần 120); gom code lặp lần thứ ba thành hàm/component chung. Không thêm code vào file đã vượt trần; lần tới sửa thì tách trước.
- **Gắn mã truy vết.** `// REQ: <mã>` ở hàm nghiệp vụ và đầu file màn; tên test chứa mã `AC-<MODULE>-NNN` hoặc mã `BR-<MODULE>-NNN`. Mã mới chỉ lấy theo dải đã đánh ở [docs/architecture/decisions.md](../architecture/decisions.md) và `docs/domains/`; không tự bịa mã trùng.
- **Nguồn sự thật là tài liệu, không phải SRS:** quyết định kiến trúc ở [docs/architecture/decisions.md](../architecture/decisions.md) (`ADR-NNN`), nghiệp vụ ở `docs/domains/<module>/domain.md`, quy tắc có mã ở [docs/business-rules.md](../business-rules.md). Code theo đề xuất còn "chờ chốt" trong [docs/progress/pending/](../progress/pending/README.md) thì ghi mã `ADR-NNN` trong comment.
- **Tiền không dùng số thực.** Lưu bằng Prisma `Decimal` (giá, điện, nước, cọc); trả ra API dạng chuỗi thập phân kèm đơn vị VND, không bọc `Number()` rồi tính. Đọc [docs/business-rules.md](../business-rules.md) nhóm `MONEY`.
- **Thời gian lưu UTC**, hiển thị theo `Asia/Ho_Chi_Minh`; không lưu giờ địa phương.
- **Phụ thuộc:** hỏi người dùng trước khi thêm gói mới; ghim phiên bản chính xác (không `^`, không `latest`); thêm hoặc đổi gói, image, công cụ thì cập nhật [docs/tech-stack.md](../tech-stack.md).
- **Không commit** `.env`, `.env.local`, khóa, token, mật khẩu; không đọc hay in `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`.
- **Đọc có chọn lọc:** file nguồn > 200 dòng thì dùng `grep`/`Select-String` tìm symbol rồi chỉ đọc đoạn cần theo số dòng; không đọc nguyên file nguồn lớn (ví dụ `backend/src/rooms/rooms.ward-names.ts` 857 dòng dữ liệu tra cứu). Không đọc `node_modules/`, `dist/`, `.next/`, lockfile, `tsconfig.tsbuildinfo`.
- **Sổ lỗi:** review thay đổi backend, frontend hay dữ liệu thì kiểm theo tệp tương ứng trong [docs/pitfalls/](../pitfalls/README.md); luồng có giá, cọc, duyệt thì kiểm thêm [docs/business-rules.md](../business-rules.md). Sửa lỗi hoặc review bắt được lỗi kiểu mới thì thêm một dòng vào đúng mục, có nguồn; lỗi đã có dòng thì tăng "Gặp lại", từ 2 lần thì đưa lên test hoặc luật máy theo bước "Bài học" của [update-rules.md](../progress/update-rules.md) mục 4.

## Luật cứng — frontend

- Route trong `src/app` theo cây đã chốt: `(auth)/login|register|forgot-password`, `(main)/` (trang chủ), `rooms`, `rooms/[id]`, `post`, `post/[id]`, `chat`, `dashboard`, `profile`, `(admin)/admin/{dashboard,users,rooms,reviews,reports}`. Màn mới phải có mã `SCR-<MODULE>-NN` trong `screen-map.md` trước khi code.
- Đầu file màn (page/layout) có `// SCR:<MODULE>-NN` và `// REQ: <BR/FR/ADR liên quan>`; file component kebab-case (`room-card.tsx`), component export PascalCase (`RoomCard`).
- Dữ liệu chỉ qua `src/lib/api/*.api.ts` (axios ở `src/lib/axios.ts`) + TanStack Query; không `fetch` thẳng trong component, danh mục tìm kiếm tĩnh đặt ở `src/lib/catalog/`.
- Không nghiệp vụ ở web: không tự tính giá, cọc, tổng chi phí thuê, phí điện nước, điểm gian lận; backend trả số đã tính.
- Tiền hiển thị qua `formatMoney` (`src/lib/money-format.ts`, nhận chuỗi thập phân); ngày/giờ qua `src/lib/time-format.ts`; không `new Intl.*`/`toLocaleString` rải trong component.
- State dùng chung ở `src/stores/` (Zustand); state cục bộ giữ trong component.
- Màu, cỡ chữ, khoảng cách, bo góc chỉ qua lớp Tailwind + token shadcn trong `src/app/globals.css`; không mã màu viết cứng, không `style=` (ngoại lệ có lý do ghi comment).
- Component shadcn ở `src/components/ui/` không sửa tay (trừ khi cập nhật từ shadcn); wrapper riêng đặt ở `src/components/<nhóm>/`.
- Agent giao diện không sửa `backend/`; cần đổi API thì ghi việc `ENG-NNN` cho backend.

## File đang vượt trần

| File (`frontend/`) | Dòng | Việc tách |
|---|---|---|
| `src/app/(main)/post/page.tsx` | 1.075 | `WEB-002` |
| `src/app/(main)/post/[id]/page.tsx` | 888 | `WEB-002` |
| `src/app/(main)/rooms/[id]/page.tsx` | 846 | `WEB-002` |
| `src/app/(main)/chat/page.tsx`, `src/components/layouts/header.tsx` | 575, 525 | `WEB-002` |

Tách theo `_components/` của route hoặc `src/components/<nhóm>/`; không thêm dòng vào file gốc.

## Lệnh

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

## Đọc tiếp

- Chỉ mục tài liệu: [docs/README.md](../README.md).
- Luật nghiệp vụ: [business-rules.md](../business-rules.md).
- Sổ lỗi khu vực: [pitfalls/frontend.md](../pitfalls/frontend.md).
- Việc đang làm: [progress/todo/frontend.md](../progress/todo/frontend.md).
