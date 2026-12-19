# Đã làm — docs — packages

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Kiểu chat dùng chung và E2E ràng buộc hai chiều (`ENG-008`)

- Việc: thêm `packages/shared-types/src/chat.ts` (`ChatParticipant`, `ChatMessageResponse`, `ChatRoomSummary`, `ConversationResponse` với `price` dạng chuỗi theo `BR-MONEY-002`); web dùng lại `ConversationResponse` trong `chat.api.ts`. Thêm `frontend/e2e/contract-shared-types.spec.ts` kiểm phản hồi thật của `GET /rooms/:id` khớp `RoomResponse`.
- Mã: `ENG-008`, `API-002`, `BR-MONEY-002`, `ADR-001`, `ADR-006`; `AC-API-070/071`
- File: `packages/shared-types/src/{chat.ts,index.ts}`, `frontend/src/lib/api/chat.api.ts`, `frontend/e2e/contract-shared-types.spec.ts`
- Kiểm: theo commit gốc: `node tools/build-packages.js`, `tsc`, web lint/build đạt, `test:e2e` web 19/19 (4 skip do thiếu tài khoản mẫu), `check-docs` 0 lỗi
- Commit: `5b18fbc` (bổ sung mục `done/` vì commit gốc chưa ghi)

### Sửa deploy Vercel và Render: `dist` của gói bị gitignore

- Việc: `packages/*` khai `main: dist/index.js` nhưng **`dist/` bị gitignore**. Trên máy dev `dist` có sẵn nên mọi thứ xanh; deploy clone repo thì không có `dist`, nên cả hai nền tảng đều hỏng — và chỉ hỏng **sau khi deploy**:
  - Vercel: `Module not found: Can't resolve '@phongtro/shared-types'` (4 file: `admin/reports`, `dashboard`, `layouts/header`, `layouts/mobile-menu-drawer`).
  - Render: `TS2307: Cannot find module '@phongtro/money'` / `'@phongtro/shared-types'`.
- Cách sửa (hai lỗi khác nhau, cùng gốc):
  - `tools/build-packages.js`: build cả hai gói rồi **chép `dist` vào bản copy** trong `node_modules/@phongtro/*`. Chép là bắt buộc vì `frontend/.npmrc` đặt `install-links=true` (cần cho Windows — Turbopack Next 16 không đi theo junction) khiến npm **copy** gói lúc install, và bản copy không tự cập nhật khi build lại `packages/*/dist`. Gọi `tsc` bằng chính `node` đang chạy — Node ≥ 20 chặn `spawnSync` với `.cmd` trên Windows (`EINVAL`).
  - `frontend/package.json`: `prebuild` → `npm run build` tự chạy bước trên. Vercel gọi `npm run build` nên `prebuild` cũng chạy.
  - `backend/dockerfile`: build context phải là **gốc repo** (vì `file:../packages/...`); nâng Node 18 → 22 (Node 18 EOL 2025-04, NestJS 11 cần ≥ 20).
- **Lỗi thứ hai chỉ tìm ra bằng Docker thật:** bản sửa đầu build gói **trước** rồi mới `COPY backend ./` và vẫn đỏ. Thêm bước debug in trạng thái file cho thấy: `TRUOC COPY: CO DIST` → `SAU COPY: KHONG CO` — `COPY backend ./` ghi đè `node_modules/@phongtro/*` và bỏ mất `dist`, vì `.dockerignore` của repo có `dist`. Đảo thứ tự: `COPY backend ./` trước, rồi mới build gói. Nếu chỉ đọc Dockerfile thì thứ tự cũ trông "hợp lý" và rất dễ kết luận sai là script hỏng.
- Mã: `ENG-008`, `ADR-006`, `API-002`; `PIT-610`, `PIT-611`
- File: `tools/build-packages.js` (mới), `frontend/package.json` (`prebuild`), `backend/dockerfile`, `frontend/src/app/(admin)/admin/reports/page.tsx` (sửa dòng import bị ghép)
- Kiểm: **mô phỏng đúng môi trường deploy**, không kiểm khi `dist` còn trên máy —
  - Vercel: xoá `packages/*/dist` + `node_modules/@phongtro/*/dist` → `npm install` (thành công nhưng bản copy **không có** `dist`, đúng trạng thái Vercel) → `npm run build` → `prebuild` build + chép `dist` → `next build` **Compiled successfully**; xác nhận `node_modules/@phongtro/*/dist` = true sau build.
  - Render: `docker build -f backend/dockerfile .` → `naming to ... done`, không còn `error TS`; trong image có `dist/main.js`, `money/dist`, `shared-types/dist`; `require('@phongtro/money')` và `require('@phongtro/shared-types')` đều **OK**; `require('./dist/main.js')` → `LOADED OK` (sau đó Prisma báo `P1001` vì DATABASE_URL giả trong lệnh test).
  - Web: `npx tsc --noEmit` đạt, `npm run lint` 0 lỗi.
- Commit: `fix(build): sửa lỗi "Can't resolve @phongtro/shared-types" khi deploy Vercel` (`61eda5d`), `fix(docker): sửa lỗi build Render ...` (`ccc765c`)
- Còn lại: **chưa chạy lại trên Vercel/Render thật** — máy này không có quyền deploy; bằng chứng là mô phỏng local + `docker build` thật. Trên Render cần đặt **Root Directory = gốc repo** (không phải `backend`) và **Dockerfile Path = `backend/dockerfile`**.

### `packages/money` được dùng thật, và kiểu phản hồi vào `shared-types` (`ENG-004`, `ENG-008`)

- Việc: `packages/money` và `@phongtro/shared-types` **đã tồn tại từ trước nhưng `@phongtro/money` không được dùng ở đâu** — cả hai app đều link nhưng không file nào import. Gói có test riêng mà không ai gọi thì nó không phải "gói dùng chung", chỉ là mã chết.
  - `lease/lease.settlement.ts` `computeSettlement()`: đổi phép cộng/trừ tiền từ `Prisma.Decimal` sang `toDong`/`fromDong` (bigint đồng). **Vì sao:** `Decimal` là kiểu **lưu trữ** của CSDL, không phải kiểu tính toán nghiệp vụ — dùng nó ở đây khoá luật tiền vào Prisma, không dùng lại được ở web hay job, và đổi ORM là phải viết lại. `Decimal.toFixed(2)` chỉ còn để chuyển kiểu ở biên, không tham gia phép tính. 106 test của `lease` vẫn xanh → hành vi không đổi.
  - `packages/shared-types/src/responses.ts` (mới): `RoomResponse` (phần lõi tin đăng, tiền là chuỗi, ngày là chuỗi ISO — kiểu **đã serialize**, vì gói không được import Prisma) và `ReviewResponseCore` + `RENTAL_VERIFICATIONS`.
  - `frontend/src/types/index.ts`: `Room extends RoomResponse`. Phần khai thêm (`minStay`, `viewCount`, `owner`, `images`…) là trường **chỉ web dùng** hoặc backend chưa trả nhất quán ở mọi route — đưa vào gói lúc này sẽ là khai man.
- **Bẫy đã gặp:** `file:` dependency **copy** `dist/` lúc `npm install`, không symlink. Build gói xong mà không cài lại thì hai app vẫn đọc `dist` cũ và `RoomResponse` "không tồn tại" dù file đã có. Phải `npm install @phongtro/shared-types@file:../packages/shared-types` sau khi build gói.
- **Cố ý không chuyển:** `lease.invoice.ts` `sumInvoice()` vẫn dùng `Decimal`. Ở đó có phép **nhân `Decimal × Decimal`** (đơn giá × sản lượng có phần lẻ); chuyển sang bigint đồng sẽ **đổi hành vi làm tròn** ở giữa phép tính. Đó là việc cần quyết riêng, không gộp vào lần này.
- Mã: `ENG-004`, `ENG-008`, `BR-MONEY-001/002/006`
- File: `packages/shared-types/src/{responses.ts,index.ts}`, `packages/money/src/index.ts` (đã có), `backend/src/lease/lease.settlement.ts`, `frontend/src/types/index.ts`
- Kiểm: `tsc -p tsconfig.json` đạt cho cả hai gói; `node dist/index.test.js` đạt cho cả hai gói; `npx tsc --noEmit` đạt (hai app); `npx eslint src --max-warnings=0` đạt; `npm test` backend **745 test** đạt; `npm run lint` web 0 lỗi; `npm run build` web đạt
- Commit: `refactor(money): dùng packages/money khi tính tất toán, kiểu phản hồi vào shared-types`
- Còn lại: `Conversation` chưa vào gói; `RoomResponse` chưa dùng ở backend (backend vẫn dựng object tay — cần đổi service mới có ràng buộc hai chiều)

### Đính chính: bỏ đơn giá điện/nước khỏi tổng, thêm `usageCost` (DeepSeek Harness)

- Việc: chủ dự án xác nhận `room.electricityCost` là **đơn giá `đ/kWh`** và `room.waterCost` **lưỡng tính** (có chủ ghi `đ/m³`, có chủ ghi phí tháng). Vì vậy hàm `firstMonthTotal` ở mục dưới là **sai**: nó cộng thẳng hai đơn giá khác đơn vị vào tổng tháng (`BR-MONEY-005`). Đã thay bằng `moveInTotal({ price, deposit, waterCost, waterChargeType })` — tiền thuê + cọc, cộng thêm tiền nước **chỉ khi** `waterChargeType = 'PER_MONTH'` — và thêm `usageCost(unitPrice, quantity)` để tính tiền điện/nước khi biết sản lượng (chỉ nhận sản lượng nguyên). Cột lưỡng tính đã được xử lý ở migration `20261128000007` (`Room.waterChargeType`).
- Mã: `FR-MONEY-001`; `BR-MONEY-004`, `BR-MONEY-005`
- File: `packages/money/src/index.ts`, `packages/money/src/index.test.ts`, `frontend/src/app/(main)/rooms/[id]/_components/room-summary.tsx`, `frontend/e2e/room-detail.spec.ts`
- Kiểm: gói — `node dist/index.test.js` **24/24 test đạt** (thêm ca `usageCost` và ca nước `PER_MONTH`/`PER_M3`); frontend `tsc --noEmit` exit 0; E2E web 10/10
- Commit: chưa commit
- Còn lại: tiền điện theo sản lượng cần chỉ số công tơ (`FR-LEASE-003`); `usageCost()` đã sẵn.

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
