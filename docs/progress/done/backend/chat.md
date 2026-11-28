# Đã làm — backend — chat

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Bật lại luật ESLint và dùng `Logger` trong `chat.gateway.ts` (DeepSeek Harness)

- Việc: xoá hết `/* eslint-disable */` ở đầu `chat.gateway.ts` (5 luật), thay 3 chỗ `console.log` bằng `Logger` của Nest (`logger.log`, `logger.warn` cho lỗi gửi tin). Gõ kiểu `ChatJwtPayload` cho token verify, kiểm `typeof` cho `client.data.userId` trước khi dùng, `await client.join/leave`, thêm kiểu trả về `void`/`Promise<…>` cho handler. `handleMessage` giờ trả lỗi tiếng Việt khi chưa xác thực và log lý do.
- Mã: `ENG-005`; `PIT-101`, `PIT-103`, `AC-CHAT-003`, `AC-CHAT-005`
- File: `backend/src/chat/chat.gateway.ts`
- Kiểm: `npx tsc --noEmit -p tsconfig.json` exit 0; `npx eslint src --max-warnings=0` exit 0 (không còn directive nào trong `src/chat`); `npm test` 8 suite / 36 test đạt
- Commit: chưa commit
- Còn lại: `handleConnection` vẫn `catch {}` im lặng (`PIT-102`); chưa có test cho gateway (thuộc `ENG-003`, ưu tiên `chat`)
