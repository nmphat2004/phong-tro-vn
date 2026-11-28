# Đã làm — docs — packages

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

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
