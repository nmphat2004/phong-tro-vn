# Đã làm — backend — lease

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Hoá đơn điện nước và hai bên đối chiếu (DeepSeek Harness)

- Việc: hoàn `FR-LEASE-003` phần tiền. Bảng `utility_invoices` (`leaseId`, `period`, `electricityAmount`, `waterAmount`, `totalAmount`, `renterConfirmedAt`, `landlordConfirmedAt`, `note`), unique `(leaseId, period)`, `CHECK` tiền ≥ 0. Tiền tính từ `meter_readings` của đúng hợp đồng và đúng tháng, dùng `unitPrice` đã chép lúc ghi chỉ số (`BR-MONEY-004`) và `Decimal` (`BR-MONEY-006`). Trả kèm **dòng chi tiết** (tiêu thụ, đơn giá, thành tiền từng loại) để người thuê đối chiếu được với công tơ, không chỉ thấy tổng. API: `GET /lease/:id/invoices`, `POST /lease/:id/invoices` (chủ phòng), `POST /lease/invoices/:invoiceId/confirm` (mỗi bên tự xác nhận). Hoá đơn **đã đủ hai bên xác nhận thì không tính lại** — số đã chốt với người thuê.
- Mã: `FR-LEASE-003`; `AC-INVOICE-001…006`, `ADR-019`, `BR-MONEY-004`, `BR-MONEY-006`
- File: `backend/prisma/schema.prisma`, migration `20261128000013_add_utility_invoices`, `backend/src/lease/{lease.invoice.ts,lease.invoice.spec.ts,lease.service.ts,lease.controller.ts,dto/lease.dto.ts}`, `backend/test/lease.e2e-spec.ts`
- Kiểm: migrate 20/20 áp; `npx jest src/lease` **45/45** (16 ca hoá đơn); `npm test` 29 suite / **236 test**; `npm run test:e2e` **51/51** (thêm 7 ca hoá đơn: lập từ chỉ số, người thuê xem được, người ngoài 403, người thuê không tự lập, tháng chưa có chỉ số 400, hai bên xác nhận rồi không tính lại, người ngoài không xác nhận)
- Commit: chưa commit
- Còn lại: (1) hoá đơn **chưa gồm tiền thuê** — hiện chỉ điện + nước, nên "tổng" chưa phải tổng phải trả tháng đó; (2) chưa có job tự sinh hoá đơn hàng tháng; (3) chưa xuất hoá đơn ra PDF (hợp đồng thì đã có).


### Chỉ số điện nước gắn hợp đồng, người thuê xem được (DeepSeek Harness)

- Việc: hoàn `FR-LEASE-003` đầy đủ phần đọc. Trước đây chỉ số gắn **phòng** nên không biết ai là người thuê để cho họ xem. Nay `meter_readings` có thêm `leaseId`: chủ phòng ghi chỉ số gắn vào một hợp đồng; **người thuê của hợp đồng đó xem được** chỉ số của mình; người ngoài và người thuê cũ (hợp đồng khác) nhận `403`. Chủ phòng vẫn thấy tất cả chỉ số của phòng. Ràng buộc: hợp đồng phải **thuộc đúng phòng và đúng chủ phòng** đang ghi, sai thì `400` — tránh gắn chỉ số sang kỳ thuê của người khác.
- Mã: `FR-LEASE-003`; `AC-METER-008`, `AC-METER-009`, `AC-METER-010`, `BR-LEASE-010`
- File: `backend/prisma/schema.prisma`, migration `20261128000012_add_lease_id_to_meter_readings`, `backend/src/rooms/{rooms.meter.ts,rooms.meter.spec.ts,dto/meter-reading.dto.ts}`, `backend/test/meter-readings.e2e-spec.ts`
- Kiểm: migrate 19/19 áp; `npx jest src/rooms/rooms.meter` **14/14**; `npm test` 28 suite / **220 test**; `npm run test:e2e` **44/44** (thêm 4 ca: gắn hợp đồng, người thuê xem được `charge=300000`, người ngoài 403, gắn nhầm phòng 400)
- Commit: chưa commit
- Còn lại: (1) **chưa có màn nhập chỉ số gắn hợp đồng** — panel hiện tại trên `/dashboard` chưa có ô chọn hợp đồng, nên người thuê chưa thực sự thấy được chỉ số từ giao diện (API đã sẵn); (2) chưa sinh `utility_invoices` và chưa có bước hai bên đối chiếu hoá đơn.


### Hợp đồng thuê và phụ lục, xuất PDF tiếng Việt (DeepSeek Harness)

- Việc: `FR-LEASE-001`. Bảng `lease_contracts` (`roomId`, `landlordId`, `renterId`, `status` `DRAFT|SIGNED|ENDED`, `startDate`, `endDate`, `months`, `monthlyRent`, `deposit`, `terms` JSONB, `electricityCost`, `waterCost`, `waterChargeType`, `occupants`, ba mốc ký) và `lease_amendments` (`contractId`, `changes` JSONB, `reason`). API `POST /lease`, `GET /lease`, `GET /lease/:id`, `POST /lease/:id/sign`, `POST /lease/:id/amendments`, `GET /lease/:id/pdf`. Quyền theo năng lực: ai là bên của hợp đồng thì xem/sign được, kiểm trong service.
- **Luật chặn** (đều có test): `BR-LEASE-001` cọc ≥ 0 và không vượt tiền thuê toàn kỳ; `BR-LEASE-002` cọc trên 2 tháng phải có điều khoản ghi lý do; `BR-LEASE-004` đủ **cả hai** bên xác nhận mới `SIGNED`, sau đó không ký lại, đổi phải làm phụ lục; `BR-LEASE-008` mọi số tiền **chép từ `Room`**, không nhận từ người dùng; `BR-LEASE-007` PDF luôn có câu miễn trừ tư vấn pháp lý; `ADR-019` nền tảng không giữ tiền, không chuyển tiền — chữ ký chỉ là ghi nhận.
- **PDF**: `pdfkit` ghim `0.17.2`, font **DejaVu Sans** đóng gói ở `backend/assets/fonts` (lấy qua npm `dejavu-fonts-ttf@2.37.3`, giấy phép tự do, có chép `LICENSE-DejaVu.txt`). Font mặc định của PDFKit **không có dấu tiếng Việt** nên phải nhúng font riêng; dùng font hệ thống thì hỏng trên CI Linux.
- Mã: `FR-LEASE-001`; `BR-LEASE-001`, `BR-LEASE-002`, `BR-LEASE-004`, `BR-LEASE-007`, `BR-LEASE-008`, `AC-LEASE-001…014`
- File: `backend/prisma/schema.prisma`, migration `20261128000011_add_lease_contracts`, `backend/src/lease/{lease.module.ts,lease.controller.ts,lease.service.ts,lease.rules.ts,lease.pdf.ts}`, `backend/src/lease/dto/lease.dto.ts`, test `lease.rules.spec.ts` + `lease.pdf.spec.ts`, `backend/test/lease.e2e-spec.ts`, `backend/assets/fonts/`, `frontend/src/app/(main)/lease/[contractId]/page.tsx`, `frontend/src/lib/api/lease.api.ts`, `frontend/src/lib/messages/lease.ts`, `frontend/e2e/lease.spec.ts`
- Kiểm: migrate 18/18 áp; `npx jest src/lease` **29/29** đạt (20 luật + 9 PDF, gồm ca PDF > 2000 byte, có `FontFile2`, có `DejaVu`); `npm test` 28 suite / **219 test**; `npm run test:e2e` **40/40**; frontend `tsc` + `lint` + `build` đạt; E2E web **13/13**; PDF sinh thật kiểm bằng Node: 25 KB, 1 trang, `FontFile2=true`, `%%EOF` đúng
- Commit: chưa commit
- Còn lại: (1) **chưa có màn tạo hợp đồng** — hiện tạo qua API, cần form trong `SCR-DASH-01`; (2) `BR-LEASE-002` phần "chủ dự án xác nhận" chưa có đường xác nhận riêng, hiện chỉ bắt buộc ghi lý do; (3) `FR-LEASE-002` (biên bản nhận phòng có ảnh) và `FR-LEASE-003` đầy đủ (hoá đơn, đối chiếu hai phía) chưa làm; (4) mẫu hợp đồng **chưa qua luật sư duyệt** — câu miễn trừ đã có nhưng nội dung điều khoản vẫn là mẫu tối thiểu.

### Ghi chỉ số điện nước theo tháng, bản gọn chưa cần hợp đồng (DeepSeek Harness)

- Việc: lúc làm mục này dự án **chưa có bảng hợp đồng thuê** nên `FR-LEASE-003` đầy đủ chưa làm được. Chủ dự án chốt hướng **bản gọn**: chỉ số gắn **phòng**, chủ phòng nhập theo tháng, tính tiêu thụ và thành tiền ngay. Đã làm: bảng `meter_readings`, `POST/GET /rooms/:id/meter-readings`, panel nhập trên `/dashboard` — chi tiết ở [done/backend/rooms.md](../backend/rooms.md) và [done/frontend/dashboard.md](../frontend/dashboard.md).
- Mã: `FR-LEASE-003`; `BR-LEASE-010`, `BR-MONEY-004`, `BR-MONEY-006`
- File: `backend/src/rooms/rooms.meter.ts`, migration `20261128000008_add_meter_readings`, `frontend/src/components/room/meter-reading-panel.tsx`
- Kiểm: 13 test `rooms.meter` đạt, E2E API đạt, E2E web đạt
- Commit: đã commit ở lần làm gốc
- Còn lại: giờ **đã có `lease_contracts`** (mục trên), nên nâng được chỉ số lên gắn hợp đồng: thêm `leaseId` vào `meter_readings`, cho người thuê xem chỉ số phòng mình, sinh `utility_invoices` và bước đối chiếu hai phía.

