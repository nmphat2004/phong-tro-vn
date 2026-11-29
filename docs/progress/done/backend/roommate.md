# Đã làm — backend — recommendation (ghép ở ghép)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Ghép người ở ghép, không lộ dữ liệu nhạy cảm (DeepSeek Harness)

- Việc: `FR-REC-007` / `ENG-036`. **Bài toán:** sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là nguồn **gian lận và tranh chấp** lớn. Đã thêm `roommate_profiles` + `roommate_interests`, API `GET/PUT /roommates/profile`, `GET /roommates/suggestions`, `POST /roommates/interest`, `GET /roommates/interest/:otherId` và trang `/roommates` (`SCR-REC-03`).
- **`BR-DATA-010` — luật dễ vi phạm nhất:** giới tính, giờ giấc, thú nuôi, hút thuốc là **dữ liệu nhạy cảm**, chỉ dùng để ghép, **không trả ra ngoài**. `toSuggestion()` **không spread** hồ sơ người khác — chỉ trả `matchScore`, `reasons` (nhãn chung như "Cùng nhịp sinh hoạt"), quận chung và khoảng ngân sách chung. Có test khẳng định object gợi ý **không có** 4 trường nhạy cảm.
- **`BR-REC-001`:** toàn bộ sau `JwtGuard`; `expressInterest` chỉ trả `matched: true` khi **cả hai chiều** đều có bản ghi. Một chiều thì người kia không biết gì — tránh quấy rối và tránh lộ hồ sơ.
- **Quyết định về công thức:** cố ý **không cho điểm cho giới tính**. Gợi ý "cùng giới" là áp đặt gu ở ghép, trong khi nhu cầu người dùng khác nhau. Giới tính chỉ nên dùng để **lọc** khi người dùng chọn (chưa làm), không dùng để chấm điểm.
- Trọng số: nhịp sinh hoạt 35 (quan trọng nhất khi ở chung), thú nuôi 20, hút thuốc 20 (cả hai không thoả hiệp được), quận chung 15, ngân sách chồng nhau 10.
- Trả `NotFoundException` cho cả trường hợp hồ sơ bị ẩn — **không tiết lộ** người đó có tồn tại hay không.
- Mã: `FR-REC-007`, `ENG-036`; `BR-REC-001`, `BR-REC-002` (một phần), `BR-DATA-010`, `AC-ROOMMATE-001…006`
- File: `backend/prisma/schema.prisma`, migration `20261129000016_add_roommate_matching`, `backend/src/recommendation/{roommate.ts,roommate.spec.ts,roommate.controller.ts,recommendation.module.ts}`, `frontend/src/app/(main)/roommates/page.tsx`, `frontend/src/components/room/roommate-finder.tsx`, `frontend/src/lib/messages/roommate.ts`
- Kiểm: migrate 36/36 áp Supabase; `npx jest src/recommendation/roommate` **25/25**; `npm test` 49 suite / **590 test**; backend build + eslint sạch; frontend `tsc` + `build` đạt, lint 0 error
- Commit: chưa commit
- Còn lại: (1) **`BR-REC-002` chưa làm đủ** — schema **chưa có** model chặn người dùng và cột khoá tài khoản, nên chưa lọc được người đã chặn/bị khoá; đã ghi chú ngay trong code, **không im lặng bỏ qua luật**; (2) chưa có **lọc theo giới tính** (người dùng có nhu cầu ở ghép cùng giới); (3) chat giữa hai người đã ghép **chưa nối** — `matched: true` nhưng chưa tạo `Conversation`; (4) quận nhập tay dạng khoá `quan-1`, chưa có bộ chọn; (5) chưa có E2E.
