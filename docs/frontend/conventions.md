# Quy ước giao diện web

> **Tóm tắt:** Quy ước cho `frontend/src`: token màu trong `app/globals.css`, Tailwind 4 + shadcn, tiền và ngày qua một hàm định dạng duy nhất, bốn trạng thái màn (đang tải, rỗng, lỗi, không có quyền), điều hướng theo vai trò đang có.
> **Đọc khi:** Làm màn mới, sửa component, chọn màu/khối, định dạng tiền hay ngày.
> **Không cần đọc nếu:** Chỉ sửa backend hay tài liệu kiến trúc.

Luật cứng của khu vực ở [frontend/AGENTS.md](../../frontend/AGENTS.md). Bản đồ màn và mã `SCR-…` ở [screen-map.md](screen-map.md). Luật kích thước component ở [coding-rules.md](../conventions/coding-rules.md) mục 1.

## 1. Stack và thư mục

| việc | Ở đâu |
|---|---|
| Trang theo route | `src/app/<nhóm>/<route>/page.tsx` (nhóm `(auth)`, `(main)`, `(admin)`), chỉ ráp và lấy dữ liệu |
| Component dùng chung | `src/components/<nhóm>/` (`room/`, `layouts/`, `profiles/`, `review/`, `analytics/`) |
| Component shadcn | `src/components/ui/` — không sửa tay trừ khi cập nhật từ shadcn |
| Gọi API | `src/lib/api/<module>.api.ts` qua `src/lib/axios.ts`; dữ liệu màn qua TanStack Query |
| State dùng chung | `src/stores/<chủ-đề>.store.ts` (Zustand) |
| Hook | `src/hooks/use<ChủĐề>.ts` |
| Kiểu dùng chung | `src/types/index.ts` (chuyển dần sang `packages/@phongtro/shared-types`, `ENG-008`, `LC-002` đã chốt `npm` + `file:`) |
| Danh mục tĩnh (quận, khoảng giá, loại phòng) | hiện ở `src/data/data.ts`; đích là `src/lib/catalog/` (`WEB-008`) |

Next.js 16: `params` và `searchParams` là `Promise`, dùng `PageProps`/`LayoutProps` của Next. Đọc `node_modules/next/dist/docs/` trước khi dùng API lạ.

## 2. Màu, cỡ, khoảng cách, bo góc

- Toàn bộ token nằm ở `src/app/globals.css`: biến gốc `:root` (`--primary: #4338ca`, `--background: #fafafa`, `--destructive`, `--success`, `--warning`, `--radius: 0.75rem`…), bảng tối `.dark`, rồi `@theme inline` ánh xạ sang lớp Tailwind (`--color-primary` → `bg-primary`, `text-primary`).
- **Chỉ dùng lớp sinh từ token**: `bg-primary`, `text-muted-foreground`, `border-border`, `bg-destructive`, `rounded-lg`, `text-sm`. Không viết mã màu (`#4338ca`, `bg-[#fafafa]`), không `style={{ color: … }}`, không số lẻ (`p-3.5`, `gap-1.5`).
- Cần màu mới: **không tự thêm**; báo chủ dự án (thêm token là thay đổi dùng chung). Ngoại lệ có lý do thì ghi comment `` // ngoại lệ: <lý do> `` ngay chỗ đó.
- Cấu trúc một khối màn: dùng `Card` (`components/ui/card.tsx`), `Button` (`button.tsx`, biến thể `variant`), `Badge`, `Input`, `Textarea`, `Select`, `Label`, `Separator`, `Skeleton`, `Pagination`. Không dựng lại nút/ô nhập bằng `div`.
- Đang có `bg-success`/`bg-warning` trong token nhưng **chưa** ánh xạ trong `@theme inline` — `bg-success` hiện không sinh CSS. Dùng chữ + `Badge` có `variant` cho đến khi chủ dự án đồng ý thêm ánh xạ (`WEB-004` không bao gồm việc này).

## 3. Tiền (VND)

- **Một hàm duy nhất**: `formatMoney`, nhận **chuỗi thập phân** như API trả (`"3500000.00"`), trả `"3.500.000 đ"`; chia theo nhóm nghìn kiểu Việt Nam (dấu `.`), không ký hiệu quốc tế `₫`, không phần lẻ khi `.00`.
- Đặt trong `src/lib/money-format.ts` (chưa có; `src/lib/utils.ts:8` có `formatCurrency` nhận `number` — đích là thay thế, không giữ hai hàm). Việc cấp mã `WEB-006` (`LC-006` / `ADR-018` đã chốt).
- Không bọc `Number()` lên giá trị tiền; không `toLocaleString` trong component (chín chỗ đang làm, xem [pitfalls/frontend.md](../pitfalls/frontend.md) PIT-206). Unit đặt cạnh số qua hằng: `đ/tháng`, `đ/kWh`, `đ/m³`, `đ/tháng ngoài giá thuê`.
- Tổng chi phí (giá thuê + điện + nước + phí cố định) **do backend trả**; web không cộng (`BR-MONEY-001`).
- Người dùng **nhập** tiền bằng chuỗi số, hiển thị tách nghìn ngay khi gõ (component `PriceInput` cần tạo, cùng `WEB-006`).

## 4. Ngày, giờ

- Múi giờ hiển thị **`Asia/Ho_Chi_Minh`** cố định, không theo máy người dùng. Backend trả ISO UTC (`...Z`).
- `src/lib/time-format.ts` hiện chỉ có `formatRelativeTime` (trả "Vừa xong", "3 giờ trước", cuối cùng `toLocaleDateString('vi-VN')`). Mở rộng thành `formatDate(iso)` → `dd/mm/yyyy`, `formatDateTime(iso)` → `dd/mm/yyyy HH:mm`, bỏ chuỗi viết cứng ra hằng (`WEB-006`).
- Tin nhắn chat hiện giờ gửi: `formatRelativeTime` cho mốc gần, `formatDateTime` cho mốc cũ.

## 5. Trạng thái màn

Mỗi màn có dữ liệu phải có đủ bốn trạng thái, mỗi trạng thái một component chung (đặt ở `src/components/ui/` hoặc `src/components/layouts/`):

| Trạng thái | Khi nào | Thành phần | Ghi chú |
|---|---|---|---|
| Đang tải | `isPending` của query | `Skeleton` theo bố cục thật (không spinner giữa màn trắng) | Lần tải đầu dùng skeleton; lần tải lại dùng chỉ báo nhỏ ở góc |
| Rỗng | thành công, `data.length === 0` | `EmptyState` có tiêu đề + một câu + nút hành động (ví dụ "Xóa bộ lọc") | Không dùng câu "Không có dữ liệu" chung chung |
| Lỗi | `isError` | `ErrorState` có mã lỗi rút gọn + nút "Thử lại" (`refetch`) | Không hiện lỗi thô của axios; map `400/401/403/404/500` sang câu tiếng Việt |
| Không có quyền | người dùng không đủ quyền xem màn | trang `403` riêng | Hiện lý do, không tự chuyển trang im lặng |

Toàn bộ phần "đang tải/lỗi" hiện **chưa có** `loading.tsx`/`error.tsx` ở route nào (`WEB-004`). Màn mới phải có ba file này trước khi coi là xong.

## 6. Điều hướng và quyền

- Phân quyền hiện là `Role` (`ADMIN`, `LANDLORD`, `RENTER`) từ `useAuthStore().user.role`. Không thêm nhánh vai trò mới; `LC-001` đã chốt ([ADR-011](../architecture/decisions.md)) chuyển sang helper `can(...)` (`WEB-007`).
- Luật chuyển trang đang có: `(main)/layout.tsx:14` chuyển `ADMIN` khỏi mọi route `(main)` trừ `/rooms/[id]`; `(admin)/layout.tsx:45` chặn không phải `ADMIN`; `/dashboard` và `/post` chặn không phải `LANDLORD`.
- Menu: `components/layouts/header.tsx` (chung) và cột điều hướng trong `(admin)/layout.tsx`. Mục menu chỉ hiện khi người dùng dùng được (ẩn hẳn, không chỉ vô hiệu hóa).
- Link nội bộ luôn dùng `next/link`; tham số route tiếng Việt giữ nguyên (`/rooms`, `/post`).

## 7. Chữ và nội dung

- Tiếng Việt có dấu, câu ngắn. Nhãn nút bắt đầu bằng động từ ("Gửi tin nhắn", "Lưu phòng").
- Chữ hiển thị chưa tách khỏi component (`WEB-001`): `LC-005` đã chốt tách ra `src/lib/messages/<module>.ts` (chưa cài `next-intl`); màn mới không được thêm chuỗi tiếng Việt viết cứng.
- Không hiển thị mã kỹ thuật (`PIT-…`, `ENG-…`, `BR-…`, giá trị enum như `AVAILABLE`) cho người dùng; ánh xạ enum → câu qua một hàm (`roomStatusLabel`).

## 8. Tiếp cận

- Mỗi ảnh có `alt` nói nội dung (không "ảnh phòng"); nút chỉ có icon phải có `aria-label`; form có `Label` gắn `htmlFor`.
- Trạng thái thông báo qua `toast` (sonner, `components/ui/sonner.tsx`) và không chỉ đổi màu.
- Không tắt zoom; chữ tối thiểu `text-sm`; vùng bấm tối thiểu 44 px.

## 9. Kiểm trước khi báo xong

```powershell
cd frontend; npm run lint; npm run build
```

Chưa có `tsc --noEmit` và chưa có Playwright (`WEB-003`). Ngoài hai lệnh trên, mở trang đã sửa trên `npm run dev` và xem cả khi đăng nhập và chưa đăng nhập; nói rõ đã xem route nào. Màn mới phải có mã `SCR-…` trong [screen-map.md](screen-map.md) trước khi code.
