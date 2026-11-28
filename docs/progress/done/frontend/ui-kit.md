# Đã làm — frontend — ui-kit

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Tách nhãn màn quản lý báo cáo của admin (DeepSeek Harness)

- Việc: `WEB-001` bước 1 cho `(admin)/admin/reports` — màn nhiều chuỗi tiếng Việt nhất trong nhóm admin (`src/lib/messages/admin-reports.ts`): tiêu đề, cột bảng, nút hành động, thông báo toast, câu xác nhận xoá. Nhãn **trạng thái** không đưa vào file này mà lấy từ `REPORT_STATUS_LABELS` của `@phongtro/shared-types` — trước đó màn viết tay lại 3 nhãn, lệch nguồn với gói chung.
- Mã: `WEB-001`, `API-002`; `SCR-ADMIN-05`, `PIT-201`
- File: `frontend/src/lib/messages/admin-reports.ts`, `frontend/src/app/(admin)/admin/reports/page.tsx`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 17 route; kiểm bằng script Node xác nhận không còn chuỗi tiếng Việt viết cứng ngoài className/import
- Commit: chưa commit
- **Lỗi đã sửa**: file nhãn ban đầu có hai khoá cùng tên `roomDeleted` (một cho "Phòng đã bị xóa", một cho toast xoá) — `tsc` bắt được `TS1117`, đã đổi toast thành `roomRemoved`.
- Còn lại: `(admin)/users`, `(admin)/rooms`, `(admin)/reviews`, `(admin)/dashboard`, `(auth)/*`, `profile`, `chat` vẫn viết chuỗi cứng — làm mỗi lần chạm màn đó.


### Tách nhãn thẻ phòng (DeepSeek Harness)

- Việc: `WEB-001` bước 1 tiếp cho `room-card.tsx` — ba nhãn trạng thái ("Còn phòng", "Đã thuê", "Đã cho thuê") chuyển vào `src/lib/messages/room-card.ts`. Giữ hai nhãn "đã thuê" khác nhau vì bản lưới cần câu đầy đủ, bản danh sách cần chữ ngắn cho vừa badge.
- Mã: `WEB-001`; `SCR-ROOM-02`, `PIT-201`
- File: `frontend/src/lib/messages/room-card.ts`, `frontend/src/components/room/room-card.tsx`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: các màn `(admin)`, `(auth)`, `profile`, `chat` vẫn viết chuỗi cứng — làm mỗi lần chạm màn đó.


### Tách nhãn tiếng Việt của header và ngăn kéo menu (DeepSeek Harness)

- Việc: `WEB-001` bước 1 cho header — chuỗi hiển thị chuyển vào `src/lib/messages/header.ts` (24 nhãn: tên thương hiệu, placeholder tìm kiếm, chế độ sáng/tối, menu người dùng, ngăn kéo điện thoại). Nhân đây dẹp hai bản sao nhãn vai trò (`roleLabel` trong `header.tsx`, `ROLE_LABEL` trong `mobile-menu-drawer.tsx`) và dùng `ROLE_LABELS` của `packages/shared-types`.
- Mã: `WEB-001`; `LC-005`, `SCR-COMMON-02`, `PIT-201`
- File: `frontend/src/lib/messages/header.ts`, `frontend/src/components/layouts/{header.tsx,mobile-menu-drawer.tsx}`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error (13 warning cũ); `npm run build` đạt 16 route; E2E web **11/11 đạt** (header nằm ở layout chung nên E2E phủ toàn site); `grep` xác nhận không còn chuỗi tiếng Việt hiển thị viết cứng trong hai file
- Commit: chưa commit
- Còn lại: các màn khác vẫn viết chuỗi cứng (`room-card.tsx` 15 chuỗi, các màn `(admin)`, `(auth)`) — làm mỗi lần chạm màn đó theo điều kiện của `WEB-001`


### Tách nhãn tiếng Việt của màn bảng điều khiển (DeepSeek Harness)

- Việc: `WEB-001` bước 1 cho màn `/dashboard`: chuỗi hiển thị chuyển vào `src/lib/messages/dashboard.ts` (24 nhãn: tiêu đề, bộ lọc trạng thái, nút thao tác, thông điệp `toast`). Nhãn trạng thái phòng lấy từ gói dùng chung `ROOM_STATUS_LABELS` thay vì viết lại 3 lần trong `getStatusBadge`. Chưa cài `next-intl` (`LC-005` đã hoãn).
- Mã: `WEB-001`; `LC-005`, `PIT-201`
- File: `frontend/src/lib/messages/dashboard.ts`, `frontend/src/app/(main)/dashboard/page.tsx`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: các màn khác chưa tách nhãn (làm mỗi lần chạm màn đó, theo điều kiện của `WEB-001`)


### Chuyển ô bản đồ sang OpenStreetMap (DeepSeek Harness)

- Việc: bỏ `LayersControl` và ô Google (`mt1.google.com/vt/lyrs=…`) trong `room-map.tsx` (dùng ở `/rooms/[id]`) và `post-map-preview.tsx` (dùng ở `/post`), thay bằng `https://tile.openstreetmap.org/{z}/{x}/{y}.png` kèm attribution OpenStreetMap. Link "mở trên Google Maps" nằm ngoài bản đồ giữ nguyên vì không phải nguồn ô.
- Mã: `WEB-005`; `LC-003` (`ADR-010`), `PIT-701`, `SCR-ROOM-03`, `SCR-ROOM-04`
- File: `frontend/src/components/room/room-map.tsx`, `frontend/src/components/room/post-map-preview.tsx`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error; `npm run build` đạt; `grep` xác nhận không còn chuỗi `google.com/vt`
- Commit: chưa commit
- Còn lại: chưa mở `npm run dev` xem ô bản đồ tải thật trên `/rooms/[id]` và `/post`


### Định dạng tiền và ngày một chỗ (DeepSeek Harness)

- Việc: tạo `src/lib/money-format.ts` với `formatMoney` nhận **chuỗi thập phân** API trả về (`"3500000.00"` → `"3.500.000 đ"`), không đi qua `Number()`; thêm `formatMoneyInMillions` cho thẻ giá rút gọn (thay `Number(price) / 1e6` trong `price-tag.tsx`). Xoá `formatCurrency` khỏi `src/lib/utils.ts` (file còn `cn`). Mở rộng `src/lib/time-format.ts` thêm `formatDate`, `formatDateTime`, `formatTime`, tất cả ghim `timeZone: 'Asia/Ho_Chi_Minh'`.
- Mã: `WEB-006`; `BR-MONEY-002`, `LC-006` (`ADR-018`)
- File: `frontend/src/lib/money-format.ts`, `frontend/src/lib/time-format.ts`, `frontend/src/lib/utils.ts`, `frontend/src/components/room/price-tag.tsx`, 6 route `(main)`/`(admin)` đã đổi chỗ gọi
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` 0 error (18 warning cũ); `npm run build` đạt 16 route; đối chiếu chuỗi thật: `formatMoney("3500000.00")` → `3.500.000 đ`, `formatMoney("1234567.89")` → `1.234.567,89 đ`, `formatMoneyInMillions("850000")` → `0,85`
- Commit: chưa commit
- Còn lại: `frontend/src/types/index.ts` còn khai `price: number` — đổi sang `string` khi làm `ENG-004` (backend chưa trả chuỗi)

### Thêm `loading.tsx`, `error.tsx`, `not-found.tsx` dùng chung ở `src/app` (Antigravity)

- Việc: tạo màn tải (`loading.tsx` dùng `Skeleton`), màn lỗi (`error.tsx` với nút `reset()` và link về `/`) và màn 404 (`not-found.tsx`), gom nhãn tiếng Việt vào `src/lib/messages/common.ts`, gắn `// SCR:COMMON-04` và cập nhật `screen-map.md`.
- Mã: `WEB-004`; `SCR-COMMON-04`, `PIT-210`
- File: `frontend/src/app/loading.tsx`, `frontend/src/app/error.tsx`, `frontend/src/app/not-found.tsx`, `frontend/src/lib/messages/common.ts`
- Kiểm: `npx eslint` 4 file mới đạt; `npm run build` trong `frontend/` đạt (exit 0)
- Commit: chưa commit
- Còn lại: chưa mở trình duyệt kiểm trực tiếp trên `npm run dev`
