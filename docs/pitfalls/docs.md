# Sổ lỗi — Tài liệu

> **Tóm tắt:** Lỗi tài liệu đã thấy thật: cùng một luật ghi ở hai nơi rồi lệch (README nói Google Maps và Redis, code dùng Leaflet và in-memory), README nói Next.js 14 trong khi code Next.js 16, tài liệu hứa tính năng chưa có, mã việc trùng nghĩa giữa hai tài liệu. Mỗi dòng dẫn `file:dòng` đã kiểm.
> **Đọc khi:** Sửa `docs/`, `README.md`, `AGENTS.md`, hoặc viết tài liệu miền.
> **Không cần đọc nếu:** Chỉ đọc code.

Cách ghi dòng mới và bậc thi hành: [README.md](README.md). Luật tài liệu: [docs-rules.md](../conventions/docs-rules.md). Mã trong dải `PIT-701…799`.

## Một luật ghi hai nơi rồi lệch

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-701 | `README.md` ghi bản đồ "powered by Google Maps API" và liệt kê `Google Maps JS API` trong stack, cùng biến `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, nhưng code dùng Leaflet (`leaflet`, `react-leaflet` trong `frontend/package.json`) với ô `mt1.google.com`, geocode dùng Nominatim | Người mới xin API key Google (có phí), tưởng cần billing; agent không biết tin README hay code; agent từng thêm biến môi trường ma | Một nguồn: `LC-003` đã chốt ([ADR-010](../architecture/decisions.md)) chuyển sang `tile.openstreetmap.org` (`WEB-005`); mục "dịch vụ ngoài" chỉ ghi ở [system-overview.md](../architecture/system-overview.md) mục 6. README đã sửa ở `DOC-003` | `frontend/src/components/room/room-map.tsx:176`, `:182`; `backend/src/analytics/analytics.controller.ts:79-80` | ghi | 0 |
| PIT-702 | `README.md` khai Redis ở stack, sơ đồ kiến trúc và `.env` mẫu, nhưng `backend/src` không có một dòng nào về Redis và `docker-compose.yml` không dựng Redis | Người mới cài Redis vô ích; agent không dám dùng bộ đệm vì tưởng đã có Redis; tài liệu mô tả hệ thống không đúng thật | Ghi rõ "không dùng Redis, giữ in-memory" ở [system-overview.md](../architecture/system-overview.md) mục 5, sửa README (`DOC-003`), đã chốt `LC-004` ([ADR-017](../architecture/decisions.md)) | `docker-compose.yml` (chỉ `postgres`); `grep -r "redis" backend/src` không ra kết quả | ghi | 0 |
| PIT-703 | `README.md` ghi "Next.js 14 (App Router)" còn `frontend/package.json` là `"next": "16.1.6"` | Agent dùng API Next 14 (`<a>` thay `Link`, `params` không phải Promise) và gặp lỗi lúc build/runtime | Sửa README khi chạm (`DOC-003`, đã sửa); đọc `node_modules/next/dist/docs/` khi dùng API lạ | `frontend/package.json` (`next`) | ghi | 0 |
| PIT-704 | Mã việc bị cấp ở nhiều nơi rồi lệch nghĩa: [system-overview.md](../architecture/system-overview.md) từng dùng `ENG-001` cho "đồng bộ migration", `ENG-003` cho "chủ phòng đổi trạng thái"; [todo/backend.md](../progress/todo/backend.md) dùng `ENG-001` cho "tách `rooms.service.ts`", `ENG-002` cho migration | Người đọc commit/dòng todo ghi `ENG-003` không biết là việc nào; mã mất giá trị truy vết | Số mã do [todo/backend.md](../progress/todo/backend.md) cấp; tài liệu khác chỉ dẫn lại, không tự cấp. Đã sửa xong ở `system-overview.md` và `fraud/domain.md` | `docs/progress/todo/backend.md` mục 1; `system-overview.md` mục 7 | máy: `node tools/check-docs.ts` | 3 |

## Tài liệu hứa hơn code

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-705 | `README.md` mô tả tính năng và hạ tầng chưa có: "Email notifications" (code chỉ gửi mã đặt lại mật khẩu qua Gmail, không gửi thông báo tin nhắn/đánh giá), "SendGrid", "GitHub Actions CI/CD", "Railway", "VNPay / MoMo", `docker compose up` khởi động cả backend và frontend | Người đọc tin đã có sẵn; khi triển khai mới phát hiện thiếu; review tài liệu không biết đâu là đề xuất | Đánh dấu rõ "(đề xuất)" cho tính năng chưa có, hoặc bỏ; giữ README làm mô tả ý tưởng, trỏ sang `docs/` để biết hiện trạng (`DOC-003`, đã sửa) | `docs/tech-stack.md` mục 7; `.github/` (chỉ có `copilot-instructions.md`) | ghi | 0 |
| PIT-706 | `frontend/AGENTS.md` cấm import `@/data/data`, nhưng hai màn đang import (`rooms/page.tsx:8`, `page.tsx:6`) và dữ liệu đó là danh mục dùng thật | Agent đọc luật không dám sửa, agent đọc code thấy chạy ổn; luật mất uy tín | Chuyển file sang `src/lib/catalog/` rồi sửa luật cùng commit (`WEB-008`, `PIT-211`) | `frontend/AGENTS.md:22`; `frontend/src/app/(main)/rooms/page.tsx:8`; `frontend/src/app/(main)/page.tsx:6` | ghi | 0 |

## Ngày tháng và cấu trúc

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-707 | Ghi ngày `dd/mm/yyyy` vào file tiến độ hoặc tên file | Ngày sai khi mở lại (không ai cập nhật); git đã có thời gian commit | Không ghi ngày ở `docs/progress/`; xem `git log` khi cần | [docs-rules.md](../conventions/docs-rules.md) mục 4; [update-rules.md](../progress/update-rules.md) (ngay sau khối tóm tắt) | ghi | 0 |
| PIT-708 | File `.md` dài hơn 150 dòng mà không có khối tóm tắt ba nhãn (`Tóm tắt`/`Đọc khi`/`Không cần đọc nếu`) | Người và agent phải mở nguyên file mới biết có cần đọc; tốn ngữ cảnh | Thêm khối ngay sau `# …` (mẫu ở [docs-rules.md](../conventions/docs-rules.md) mục 1); `DOC-002` đã kiểm tự động | [docs-rules.md](../conventions/docs-rules.md) mục 1 | máy: `node tools/check-docs.ts` | 0 |

## Chưa xác minh

- PIT-701: chưa kiểm Next.js có tự tải Google Maps tiles từ `mt1.google.com` hợp pháp hay không (điều khoản sử dụng Google).
- PIT-705: danh sách tính năng "hứa hơn code" lập theo `docs/tech-stack.md` mục 7 và `.github/`, chưa rà lại từng dòng README sau lượt sửa `DOC-003`.
