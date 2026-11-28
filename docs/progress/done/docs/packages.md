# Đã làm — docs — packages

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Đính chính: bỏ đơn giá điện/nước khỏi tổng, thêm `usageCost` (DeepSeek Harness)

- Việc: chủ dự án xác nhận `room.electricityCost` là **đơn giá `đ/kWh`** và `room.waterCost` **lưỡng tính** (có chủ ghi `đ/m³`, có chủ ghi phí tháng). Vì vậy hàm `firstMonthTotal` ở mục dưới là **sai**: nó cộng thẳng hai đơn giá khác đơn vị vào tổng tháng (`BR-MONEY-005`). Đã thay bằng `moveInTotal({ price, deposit })` = tiền thuê + tiền cọc, và thêm `usageCost(unitPrice, quantity)` để tính tiền điện/nước khi biết sản lượng (chỉ nhận sản lượng nguyên). Khối UI đổi thành "Khi nhận phòng (ước tính)", liệt kê rõ từng khoản và ghi chú lý do **không** gồm điện/nước (kèm đơn giá + đơn vị hiển thị).
- Mã: `FR-MONEY-001`; `BR-MONEY-004`, `BR-MONEY-005`
- File: `packages/money/src/index.ts`, `packages/money/src/index.test.ts`, `frontend/src/app/(main)/rooms/[id]/_components/room-summary.tsx`, `frontend/e2e/room-detail.spec.ts`
- Kiểm: gói — `node dist/index.test.js` **24/24 test đạt** (thêm 4 ca `usageCost`, gồm từ chối sản lượng lẻ); frontend `tsc --noEmit` exit 0; E2E web — test kiểm tổng = thuê + cọc **và** kiểm số sai (nếu cộng cả đơn giá) không xuất hiện
- Commit: chưa commit
- Còn lại: `waterCost` vẫn lưỡng tính trong CSDL — cùng một cột chứa hai đơn vị khác nhau. Đúng ra phải tách `waterChargeType` (`PER_M3` | `PER_MONTH`) + sản lượng; cần chủ dự án chốt vì đổi schema và dữ liệu 61 phòng hiện có (`FR-LEASE-003`)

### Gói `@phongtro/money` và khối tổng chi phí tháng đầu (DeepSeek Harness)

- Việc: tạo `packages/money` với phép tính tiền trên **`bigint` đơn vị đồng** (`toDong`, `fromDong`, `sumMoney`, `subtractMoney`, `multiplyMoney`, `compareMoney`, `firstMonthTotal`, `isMoneyString`) — làm tròn nửa lên về đồng (`BR-MONEY-006`), ném lỗi khi chuỗi tiền sai định dạng thay vì lặng lẽ ra 0. Nối vào hai app bằng `file:`; `packages/README.md` ghi gói đã có. Dùng thật: khối `SCR-ROOM-08` "Chi phí tháng đầu (ước tính)" trên `/rooms/[id]` cộng tiền thuê + điện + nước + cọc bằng `firstMonthTotal`, hiển thị qua `formatMoney`.
- Mã: `FR-MONEY-001`; `BR-MONEY-005`, `BR-MONEY-006`, `BR-MONEY-002`, `SCR-ROOM-08`, `ENG-008`
- File: `packages/money/{package.json,tsconfig.json,src/index.ts,src/index.test.ts}`, `packages/README.md`, `backend/package.json`, `frontend/package.json`, `frontend/src/app/(main)/rooms/[id]/_components/room-summary.tsx`, `frontend/e2e/room-detail.spec.ts`, `docs/tech-stack.md`
- Kiểm: gói — `tsc` exit 0, `node dist/index.test.js` **22/22 test đạt** (gồm ca số lớn `999999999999.99 + 0.01`); frontend — `tsc --noEmit` exit 0, `npm run build` đạt; E2E web — **10/10 đạt**, gồm test mới kiểm khối tổng trên phòng thật của Supabase; đối chiếu tay phòng thật: 3.500.000 + 4.000 + 100.000 + 3.500.000 = **7.104.000**
- Commit: chưa commit
- Còn lại: **giới hạn có chủ ý** — khối tổng cộng thẳng `electricityCost`/`waterCost`, đúng khi hai khoản đó là phí cố định theo tháng; nếu là đơn giá `/kWh` và `/m³` thì phải nhân sản lượng trước (`FR-LEASE-003`). Đã ghi chú trong `room-summary.tsx`.

### Mở gói dùng chung đầu tiên `@phongtro/shared-types` (DeepSeek Harness)

- Việc: tạo `packages/shared-types` (`package.json` `private: true`, phiên bản ghim `0.1.0`) chứa `Role`, `RoomStatus` + mảng giá trị, `ROLE_LABELS`, `ROOM_STATUS_LABELS`, `isRole`, `isRoomStatus`, `MoneyString`, `RoomMoney`, `MONEY_DECIMAL_PATTERN`, `isMoneyString`, `moneyToStatNumber`. Nối vào hai app bằng `"file:../packages/shared-types"` (`LC-002`/`ADR-006`, giữ `npm`, không dựng workspace). Backend dùng `ROOM_STATUS_LABELS` ở `rooms.write.ts` thay bảng nhãn chép tay; frontend dùng `Role`/`RoomStatus` trong `src/types/index.ts`.
- Mã: `ENG-008`; `LC-002`, `ADR-001`, `ADR-006`, `BR-MONEY-002`
- File: `packages/shared-types/{package.json,tsconfig.json,src/index.ts,src/room-status.ts,src/money.ts,src/index.test.ts}`, `packages/README.md`, `packages/AGENTS.md`, `backend/package.json`, `frontend/package.json`, `backend/src/rooms/rooms.write.ts`, `frontend/src/types/index.ts`, `docs/tech-stack.md`
- Kiểm: gói — `tsc -p tsconfig.json` exit 0, `node dist/index.test.js` 16/16 test đạt; backend — `npm test` 21 suite / 144 test đạt, `npm run build` đạt, `npx eslint src --max-warnings=0` exit 0; frontend — `npx tsc --noEmit` exit 0, `npm run build` đạt 16 route
- Commit: chưa commit
- Còn lại: kiểu phản hồi `Room`/`Review`/`Conversation` vẫn chép tay ở `frontend/src/types/index.ts`; gói chưa có `typescript` riêng nên build mượn `tsc` của `backend/` (nếu muốn độc lập thì thêm `typescript` ghim vào `devDependencies` của gói — cần chủ dự án đồng ý)

### Đính chính: junction của `file:` làm hỏng `next build` (DeepSeek Harness)

- Việc: sau khi cài gói, `next build` báo `Module not found: Can't resolve '@phongtro/shared-types'`. Nguyên nhân: npm tạo **junction** trong `frontend/node_modules` và Turbopack của Next 16 không đi theo junction trên Windows. Sửa bền bằng `frontend/.npmrc` đặt `install-links=true` (mọi lần cài đều chép gói thay vì tạo liên kết), giữ `transpilePackages` trong `next.config.ts`.
- Mã: `ENG-008`; `PIT-211`
- File: `frontend/.npmrc`, `frontend/next.config.ts`, `docs/pitfalls/frontend.md`
- Kiểm: `npm install` (không cờ) → `LinkType` rỗng (đã chép) → `npm run build` đạt; `npm run typecheck` exit 0
- Commit: chưa commit
- Còn lại: máy nào clone repo phải chạy `npm install` trong `frontend/` ít nhất một lần để có bản chép
