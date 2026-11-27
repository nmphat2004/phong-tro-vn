# Cần làm — frontend

> **Tóm tắt:** Nợ kỹ thuật đã xác minh của `frontend/` (Next.js 16 App Router, React 19, Tailwind 4): nhãn tiếng Việt viết cứng, năm route quá 500 dòng, chưa có test tự động, chưa có màn lỗi/đang tải dùng chung, tài liệu và code lệch nhau về bản đồ.
> **Đọc khi:** Mở phiên sửa `frontend/`.
> **Không cần đọc nếu:** Chỉ sửa `backend/` hay tài liệu.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật khu vực: [frontend/AGENTS.md](../../../frontend/AGENTS.md); quy ước giao diện: [conventions.md](../../frontend/conventions.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| WEB-001 | Chưa có next-intl; chữ tiếng Việt viết cứng rải trong component. Bước 1: tách mọi chuỗi hiển thị của một màn ra `src/lib/messages/<module>.ts` khi sửa màn đó. Bước 2 (chờ LC-005): cài next-intl, chuyển sang `messages/{vi}.json` | Bước 1 ngay, mỗi lần chạm một màn | `components/layouts/header.tsx:223,237,269,289,311,312`, `components/room/room-card.tsx:107,180`; `PIT-201` |
| WEB-002 | Tách route quá lớn thành component con trong `_components/` cạnh route: `post/page.tsx` 36 KB (1.076 dòng), `rooms/[id]/page.tsx` 37 KB (847 dòng), `chat/page.tsx` 22 KB (576 dòng), `post/[id]/page.tsx` 889 dòng (đã tách xong `rooms/page.tsx`) | **Trước mọi thay đổi trên các route đó** | `PIT-203`; trần ở [coding-rules.md](../../conventions/coding-rules.md) mục 1 |
| WEB-003 | Chưa có test Playwright, chưa có `tsc --noEmit` riêng. Thêm script `typecheck`, cài `@playwright/test`, viết 3 luồng đầu tiên: đăng ký/đăng nhập, tìm phòng trong `/rooms`, đăng tin ở `/post` | Sau ENG-007 (cần CI để chạy) | `frontend/package.json` chỉ có `dev`, `build`, `start`, `lint` |
| WEB-005 | Bản đồ: code dùng Leaflet + ô `mt1.google.com` (`components/room/room-map.tsx:176,182`), geocode dùng Nominatim; README đã sửa theo OpenStreetMap nhưng ô `mt1.google.com` vẫn chưa chốt (LC-003 là chỗ hợp pháp). Chốt rồi sửa code hoặc sửa tài liệu | Chờ chốt LC-003 | `PIT-701`; [system-overview.md](../../architecture/system-overview.md) mục 6 |
| WEB-006 | `formatCurrency` (`src/lib/utils.ts:8`) đang nhận `number` và là chỗ duy nhất định dạng tiền; nhưng nhiều màn gọi thẳng `Number(x).toLocaleString('vi-VN')`. Thêm `formatMoney(value: string)` nhận **chuỗi thập phân** (như API trả), trả `"3.500.000 đ"`, và thay hết chỗ gọi tay. Mở rộng `src/lib/time-format.ts` (hiện chỉ có `formatRelativeTime`) thành `formatDate`, `formatDateTime` theo `Asia/Ho_Chi_Minh` | Sau ENG-004 (kiểu tiền đổi trước) | `rooms/[id]/page.tsx:330,343`, `post/page.tsx:785,823,836,847,944`, `post/[id]/page.tsx:698,730,740,750`; `PIT-206` |
| WEB-007 | Rẽ nhánh theo vai trò ở 12 chỗ (`user.role === 'LANDLORD'`, `!== 'ADMIN'`). Đề xuất chuyển sang năng lực; chưa làm khi backend còn `Role` enum | Chờ chốt LC-001 | `app/(main)/layout.tsx:14`, `app/(main)/dashboard/page.tsx:40,73,80,83`, `app/(main)/post/page.tsx:203,425`, `app/(auth)/login/page.tsx:49,81,102`, `components/layouts/header.tsx:244,430` |

## 2. Đang làm

Không có dòng nào có `(đang làm: …)`.

## 3. Ghi chú

- Số dòng và kích thước file đo bằng `(Get-Content <file>).Count` và `Length` tại thời điểm viết; đo lại trước khi tách.
- `WEB-006` gộp hai việc (tiền và ngày) vì cả hai là "một hàm định dạng duy nhất": làm cùng lúc để không phải sửa hai vòng.
- Lấy mã lớn nhất đang có bằng `Select-String -Path docs\progress\*\*.md -Pattern 'WEB-\d+'`: file này cấp `WEB-001…008`.
- Việc thêm nhãn `// SCR:<MODULE>-NN` vào đầu file màn theo bảng ở [screen-map.md](../../frontend/screen-map.md) là điều kiện của `WEB-001` bước 1, không cấp mã riêng.
