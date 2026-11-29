# Đã làm — frontend — chat

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới đây. -->

### Tách nhãn tiếng Việt của `/chat` ra `lib/messages/chat.ts` (lead)

- Việc: bước 1 của `WEB-001` cho `SCR-CHAT-01` — `chat/page.tsx` (72 ký tự tiếng Việt viết cứng) và `_components/chat-area.tsx` (71). Thêm `CHAT_MESSAGES`: tiêu đề, ô tìm kiếm, câu rỗng, nhãn dự phòng khi thiếu tên phòng/người dùng, trạng thái online/offline, placeholder ô nhập, thông điệp lỗi mở/gửi.
- Mã: `WEB-001`; `SCR-CHAT-01`
- File: `frontend/src/lib/messages/chat.ts`, `frontend/src/app/(main)/chat/page.tsx`, `frontend/src/app/(main)/chat/_components/chat-area.tsx`
- Kiểm: `npx tsc --noEmit` đạt; `npm run lint` 0 lỗi; `npm run build` đạt; `npm run test:e2e` 17/17 đạt. Đã mở `/chat` trên `npm run dev` với tài khoản chủ trọ thật, ô tìm kiếm hiện đúng "Tìm kiếm cuộc trò chuyện...".
- Còn lại: không còn chỗ nào viết cứng trong `/chat`. `hooks/useSocket.ts` đã bỏ 2 `console.log` debug và đổi `console.error` khi gửi tin lỗi thành `toast.error` — trước đây tin biến mất im lặng, người dùng tưởng đã gửi và ngồi chờ phản hồi.
