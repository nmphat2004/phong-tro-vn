# Đã làm — backend — analytics (huy hiệu giá)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Huy hiệu giá hợp lý, ẩn khi thiếu mẫu (DeepSeek Harness)

- Việc: `FR-PRICE-004` / `ENG-026`. `analytics` đã ước lượng giá nhưng **không lưu** — xem tin 10 lần là 10 lần chạy mô hình, và không gắn được nhãn lên tin. Đã thêm bảng `price_estimates` (giữ **lịch sử** mỗi lần tính để đổi mô hình còn đối chiếu) + `GET /rooms/:id/price-badge` (công khai) + `POST /analytics/price-estimates/:roomId` (admin/job).
- **Luật chặn — `BR-PRICE-010`:** dưới **5 mẫu** thì **không hiện huy hiệu**, dù bản ghi có `level`. Với 3 tin quanh đó, một cái giá lạc làm cả kết luận sai. Web nói rõ lý do ("Mới có 4 tin để so sánh, cần ít nhất 5 tin…") thay vì để khoảng trắng — người dùng cần phân biệt "chưa đủ dữ liệu" với "không có dữ liệu".
- **`BR-PRICE-009`:** mọi nhãn **luôn** kèm số mẫu, ngày tính, `modelVersion` và câu miễn trừ; nhãn không chứa phần trăm, xác suất hay chữ "đảm bảo" (có test kiểm đúng việc này).
- `classifyPrice` công khai ngưỡng: dưới `minPrice` → `low`; trong khoảng → `fair`; cao hơn `maxPrice` tới 30% → `high`; hơn nữa → `very_high`.
- Mã: `FR-PRICE-004`, `ENG-026`; `BR-PRICE-009`, `BR-PRICE-010`, `AC-PRICE-001…009`
- File: `backend/prisma/schema.prisma`, migration `20261129000008_add_price_estimates`, `backend/src/analytics/{price-badge.ts,price-badge.spec.ts,price-estimate.service.ts,price-badge.controller.ts,analytics.module.ts}`, `backend/test/price-estimate.e2e-spec.ts`, `frontend/src/app/(main)/rooms/[id]/_components/{price-badge-block.tsx,room-summary.tsx}`, `frontend/src/lib/messages/price-badge.ts`
- Kiểm: migrate 28/28 áp Supabase; `npx jest src/analytics/price-badge` **17/17**; `npm test` 37 suite / **369 test**; `npm run test:e2e` **96/96** (8 ca: chưa có dữ liệu, 4 mẫu ẩn huy hiệu, 12 mẫu hiện huy hiệu kèm số mẫu + ngày, lấy bản mới nhất, 401, mức giá quy đúng); E2E web **17/17**; kiểm tay trên trình duyệt với dữ liệu thật: huy hiệu "Hợp lý" + "Dựa trên 18 tin tương tự" + câu miễn trừ đều hiện; `check-docs` 0 lỗi
- Commit: chưa commit
- **Lỗi tự sửa:** DTO lưu ước lượng thiếu decorator `class-validator` nên `whitelist: true` bóc sạch trường → service nhận `undefined` → `500`. Bẫy này đáng nhớ: DTO **phải** có decorator mới sống sót qua `whitelist`.
- Còn lại: (1) **chưa có job** tự tính và lưu ước lượng khi tin đổi — hiện phải gọi tay (cần `@nestjs/schedule`, phải hỏi trước); (2) huy hiệu chưa hiện trong danh sách `/rooms`, chỉ ở trang chi tiết; (3) `ENG-027` (cảnh báo giảm giá) đã ghi chặn ở [todo/price-drop-eng027.md](../../todo/price-drop-eng027.md) — cần sửa `NotificationPreference` trước.
