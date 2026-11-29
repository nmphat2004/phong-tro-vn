# Đã làm — frontend — room-detail

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Khối uy tín chủ phòng + lọc phòng gần trường (lead)

- Việc: hai tính năng backend đã có nhưng **không có màn nào hiện**, nên công sức tính không ai dùng.
  - **`SCR-USER-02`** — `components/room/landlord-trust-block.tsx` trên `/rooms/[id]`, cạnh thẻ chủ phòng: điểm 0–100 + 3 mức, số đánh giá đã xác thực, ngày tính, và **danh sách thành phần kèm trọng số** (`BR-TRUST-004`: công thức công khai — không bắt người dùng tin một con số bí ẩn). Dưới 3 mẫu thì **không hiện số**, chỉ nói lý do (`BR-TRUST-006`: với 2 mẫu, một đánh giá xấu làm điểm nhảy 50% và người xem hiểu sai hoàn toàn).
  - **`SCR-ROOM-10`** — mỗi trường trong `NearbySchoolsBlock` thành link `/rooms?nearSchoolId=…`; `/rooms` đọc tham số đó, truyền vào `GET /rooms` và hiện nút "Bỏ lọc trường". Đây là **đường duy nhất** để người dùng lấy `osmId`: backend lọc được từ trước nhưng `osmId` không hiện ở chỗ nào khác, nên tính năng không ai dùng được.
  - Thêm `lib/api/trust.api.ts` + `lib/messages/trust.ts` (`WEB-001`).
- Mã: `FR-TRUST-003`, `FR-SEARCH-002`, `ENG-033`; `BR-TRUST-004`, `BR-TRUST-006`, `BR-SEARCH-003`, `BR-SEARCH-004`; `SCR-USER-02`, `SCR-ROOM-10`
- File: `frontend/src/components/room/{landlord-trust-block,nearby-schools-block}.tsx`, `frontend/src/lib/api/{trust.api.ts,room.api.ts}`, `frontend/src/lib/messages/{trust,schools}.ts`, `frontend/src/app/(main)/rooms/[id]/page.tsx`, `frontend/src/app/(main)/rooms/page.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt. Đã mở trên `npm run dev`: `/rooms/[id]` hiện khối "Uy tín chủ phòng" (chủ mới có 0 đánh giá → nói rõ chưa đủ mẫu, không hiện số); `/rooms?nearSchoolId=…` hiện nút "Bỏ lọc trường" và bấm thì mất, kể cả khi `osmId` không có trong cache (backend trả 400 nhưng trang không treo).
- Commit: `feat(web): hiện uy tín chủ phòng và lọc phòng gần trường`
- Còn lại: chưa có bộ chọn trường **trên `/rooms`** cho người chưa biết muốn trường nào (hiện phải đi qua một tin cụ thể).

### Tách `/post/[id]`, `/chat` và `header.tsx` (DeepSeek Harness)

- Việc: hoàn phần còn lại của `WEB-002`. `post/[id]/page.tsx` 904 → 746 dòng (tách bước 4 "Xem trước cập nhật" ra `_components/edit-step-preview.tsx`, đồng thời sửa nhãn tiền nước theo `waterChargeType` thay vì luôn `/tháng`). `chat/page.tsx` 565 → 406 dòng (tách vùng hội thoại bên phải ra `_components/chat-area.tsx`: tiêu đề, danh sách tin, ô nhập, trạng thái trống). `components/layouts/header.tsx` 526 → 373 dòng (tách ngăn kéo menu điện thoại ra `mobile-menu-drawer.tsx`).
- Mã: `WEB-002`; `SCR-ROOM-05`, `SCR-CHAT-01`, `SCR-COMMON-02`, `PIT-203`, `ADR-011`
- File: `frontend/src/app/(main)/post/[id]/{page.tsx,_components/edit-step-preview.tsx}`, `frontend/src/app/(main)/chat/{page.tsx,_components/chat-area.tsx}`, `frontend/src/components/layouts/{header.tsx,mobile-menu-drawer.tsx}`
- Kiểm: `npx tsc --noEmit` exit 0; `npm run lint` **0 error, 13 warning** (trước 16); `npm run build` đạt 16 route; E2E web **11/11 đạt** trên Supabase thật sau khi tách
- Commit: chưa commit
- Còn lại: cả ba file vẫn trên trần 500 dòng thiết kế nếu tính cả page là "component"; phần còn lại có thể tách tiếp (`post/[id]` 3 bước đầu, `chat` danh sách hội thoại) nhưng không chặn gì.

### Tách `/rooms/[id]` thành component con (DeepSeek Harness)

- Việc: tách `page.tsx` 842 dòng thành ba component trong `_components/`: `room-summary.tsx` (tiêu đề, thông số nhanh, giá/điện/nước/cọc), `room-details.tsx` (quy định, tiện nghi, mô tả), `room-reviews-section.tsx` (điểm trung bình, danh sách đánh giá, form viết đánh giá). Bốn nhánh `{cond ? <X/> : null}` viết lại thành `&&`. Quyền sửa/xoá đánh giá chuyển sang `can(user, REVIEW_MODERATE)` (`WEB-007`). Nút "Xem bản đồ" nay là link `#room-map` thật (trước đây là `<button>` không có tác dụng).
- Mã: `WEB-002`; `SCR-ROOM-03`, `BR-REVIEW-001`, `BR-REVIEW-004`, `BR-MONEY-002`, `PIT-203`
- File: `frontend/src/app/(main)/rooms/[id]/page.tsx`, `frontend/src/app/(main)/rooms/[id]/_components/{room-summary,room-details,room-reviews-section}.tsx`
- Kiểm: `page.tsx` 842 → 516 dòng; `npx tsc --noEmit` exit 0; `npx eslint src/app/(main)/rooms/[id]` 0 error 0 warning; `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: `page.tsx` vẫn 516 dòng (sidebar chủ phòng + danh sách tin cùng khu vực chưa tách) — tách tiếp khi sửa màn này lần nữa; chưa mở `npm run dev` kiểm hiển thị
