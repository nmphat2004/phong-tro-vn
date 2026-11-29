# Đã làm — backend — rooms (tổng chi phí tháng)

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tổng chi phí mỗi tháng, trả về khoảng (DeepSeek Harness)

- Việc: `FR-MONEY-001` phần còn lại / `ENG-025`. Trước đây tin chỉ ghi giá thuê, điện, nước; người thuê **không biết** internet, gửi xe, phí quản lý, rác tốn bao nhiêu nên vào ở mới bị sốc. Khối trên `/rooms/[id]` chỉ cộng thuê + cọc, chưa trả lời được câu hỏi thật: *mỗi tháng tôi phải trả bao nhiêu?* Đã thêm bảng `room_cost_items` (`kind`, `amount`, `unit`, `note`) với enum `CostKind` (8 loại) và **`CostUnit`** (5 đơn vị: `PER_MONTH`, `PER_KWH`, `PER_M3`, `PER_PERSON`, `ONE_TIME`); API `GET /rooms/:id/cost-breakdown?occupants=` (công khai) và `PUT /rooms/:id/costs` (chủ phòng).
- **Quyết định cốt lõi — cột `unit`:** nhờ nó hệ thống biết khoản nào cộng thẳng vào tổng tháng và khoản nào **phải nhân mức sử dụng trước**. Không có cột này thì lại quay về đúng lỗi cũ: cộng đồng với đồng/kWh (`BR-MONEY-005`).
- **Quyết định thứ hai — trả về KHOẢNG, không một con số** (`BR-MONEY-007`): tiền điện/nước phụ thuộc mức dùng mà người thuê chưa biết. Một con số duy nhất cho "tổng tháng" là **nói dối có hệ thống** — người dùng tin rồi bị sốc khi hoá đơn thật cao hơn. Vì vậy tính theo ba mức dùng giả định (thấp/vừa/cao: 30–80 kWh và 2–5 m³ mỗi người mỗi tháng), trả `{ low, medium, high }` kèm `assumptions` và một câu `explanation` nêu rõ giả định.
- `BR-MONEY-008`: khoản `ONE_TIME` **không** cộng vào tổng tháng, báo riêng ở `oneTimeTotal`; ràng buộc CSDL chỉ cho `ONE_TIME` đi với loại `OTHER`. Tin cũ chưa khai bảng chi phí thì **suy từ các cột tiền trên `Room`** (giá thuê, đơn giá điện, đơn giá nước theo `waterChargeType`) để bảng không rỗng, và trả `missingKinds` cho biết tin **chưa khai** khoản nào.
- Mã: `FR-MONEY-001`, `ENG-025`; `BR-MONEY-001`, `BR-MONEY-004`, `BR-MONEY-005`, `BR-MONEY-007`, `BR-MONEY-008`, `AC-COST-001…004`
- File: `backend/prisma/schema.prisma`, migration `20261129000007_add_room_cost_items`, `backend/src/rooms/{rooms.cost.ts,rooms.cost.spec.ts,rooms.cost.service.ts,rooms.controller.ts,rooms.module.ts}`
- Kiểm: migrate 27/27 áp Supabase; `npx jest src/rooms/rooms.cost` **19/19**; `npm test` 36 suite / **352 test**; `npm run test:e2e` **88/88**; `npx eslint src --max-warnings=0` + `npx tsc --noEmit` sạch
- Commit: chưa commit
- Còn lại: (1) **web chưa dùng API mới** — khối `/rooms/[id]` vẫn cộng thuê + cọc, cần đổi sang hiện khoảng ba mức; (2) **chưa có form** để chủ phòng khai các khoản (chỉ có API); (3) mức dùng giả định **chưa đổi được** theo vùng/nhu cầu; (4) `GET /rooms/:id/cost-breakdown` chưa có E2E riêng — chỉ có unit test cho phần tính, phần đọc DB nên có E2E khi nối web.
