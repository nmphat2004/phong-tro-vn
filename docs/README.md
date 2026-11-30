# Chỉ mục tài liệu Phòng trọ VN

> **Tóm tắt:** Bảng chỉ mục mọi file trong `docs/`: đường dẫn, mục đích, đọc khi nào.
> **Đọc khi:** Mới mở dự án, cần tìm tài liệu theo chủ đề, hoặc trước khi tạo file tài liệu mới.
> **Không cần đọc nếu:** Đã biết đúng file cần mở.

Nguồn sự thật của dự án là **code** cộng **ADR** ([architecture/decisions.md](architecture/decisions.md)). Không có SRS, không có file đặc tả sinh tự động. Tài liệu viết tiếng Việt có dấu (ADR-005).

Cột "Trạng thái" ghi theo lúc viết file này: **có** là file đã có nội dung. Thấy một file trong `docs/` chưa có dòng ở đây thì thêm dòng mới, không sửa mục của người khác.

`docs/domains/` đã có đủ 11 module. Tài liệu khác thấy trong `docs/` mà chưa có số ở đây thì thêm dòng mới, không sửa mục của người khác.

Số hiệu `ENG-` và `LC-` **chỉ cấp hai nơi**: [docs/progress/todo/](progress/todo/README.md) (việc kỹ thuật) và [docs/progress/pending/](progress/pending/README.md) (câu hỏi chờ chốt). Tài liệu kiến trúc chỉ **dẫn** số đã có ở đó; chưa có thì ghi "chưa có số".

## Bắt đầu

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| [README.md](../README.md) | Giới thiệu sản phẩm, cách chạy local. Lệch với code ở vài chỗ — xem [tech-stack.md](tech-stack.md) mục 7 | Lần đầu chạy dự án | có |
| [architecture/system-overview.md](architecture/system-overview.md) | Bức tranh chung: 2 app, 11 module, luồng yêu cầu, ranh giới | Tìm hiểu kiến trúc | có |
| [architecture/data-model.md](architecture/data-model.md) | 14 model Prisma, trạng thái phòng, bất biến, lệch schema ↔ migration | Chạm CSDL | có |
| [architecture/runtime-hosting.md](architecture/runtime-hosting.md) | Free tier ngủ 15 phút, @Cron không chạy, /health + /internal/cron/daily, hạn mức 750 giờ | Cấu hình ping/cron, job đêm không chạy | có |
| [tech-stack.md](tech-stack.md) | Công nghệ, phiên bản thật, lệch với README | Thêm hay đổi phụ thuộc | có |

## Luật

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| `AGENTS.md` (gốc repo) | Luật chung cho agent và người: lệnh chạy, cách cập nhật tiến độ | Mở phiên làm việc | có |
| `backend/AGENTS.md`, `frontend/AGENTS.md`, `packages/AGENTS.md` | Luật riêng từng khu vực | Sửa mã trong khu vực đó | có |
| [business-rules.md](business-rules.md) | Mã `BR-<MODULE>-NNN` theo 11 nhóm, trích từ code | Luồng có tiền, đánh giá, duyệt, dữ liệu cá nhân | có |
| `docs/conventions/coding-rules.md` | Trần độ dài file/hàm, luật TypeScript, Prisma, tiền `Decimal` | Viết code | có |
| `docs/conventions/docs-rules.md` | Khối tóm tắt, một nguồn mỗi luật, độ dài | Viết tài liệu | có |
| `docs/conventions/naming.md` | Đặt tên file, biến, mã | Đặt tên mới | có |
| `docs/conventions/git.md` | Khuôn nhánh, khuôn commit, quy trình PR | Tách nhánh, commit | có |
| `docs/conventions/agent-instructions.md` | Công cụ AI nào tự nạp file luật nào | Cài agent mới | có |

## Kiến trúc

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| [architecture/system-overview.md](architecture/system-overview.md) | Sơ đồ, bảng 11 module, cây route, bốn luật ranh giới | Cần biết một yêu cầu đi qua đâu | có |
| [architecture/data-model.md](architecture/data-model.md) | Bảng model, ERD, `RoomStatus`, số dẫn xuất, khóa chống trùng, cascade, lệch migration | Sửa schema, viết migration | có |
| [architecture/decisions.md](architecture/decisions.md) | `ADR-001`…`ADR-019` và bảng `LC-001`…`LC-012` đã chốt | Đổi kiến trúc, không hiểu vì sao code làm vậy | có |

## Miền nghiệp vụ

Mỗi module backend một thư mục `docs/domains/<module>/domain.md`, sinh từ [templates/domain-template.md](templates/domain-template.md) (16 mục). Tên thư mục trùng tên thư mục code dưới `backend/src/`.

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| [templates/domain-template.md](templates/domain-template.md) | Khuôn 16 mục cho tài liệu miền. Trỏ tới [frontend/screen-map.md](frontend/screen-map.md) và [proposals/features-roadmap.md](proposals/features-roadmap.md) | Viết `domain.md` mới | có |
| `docs/domains/auth/domain.md` | Đăng ký, đăng nhập, JWT, Google, quên mật khẩu | Sửa `backend/src/auth/` | có |
| `docs/domains/users/domain.md` | Hồ sơ, đổi mật khẩu, xoá mềm, phòng đã lưu | Sửa `backend/src/users/` | có |
| `docs/domains/rooms/domain.md` | Đăng tin, tìm kiếm, chi tiết phòng, báo cáo | Sửa `backend/src/rooms/` | có |
| `docs/domains/reviews/domain.md` | Điều kiện đánh giá, chấm gian lận, `avgRating` | Sửa `backend/src/reviews/` | có |
| `docs/domains/chat/domain.md` | Hội thoại, tin nhắn REST và Socket.io | Sửa `backend/src/chat/` | có |
| `docs/domains/notifications/domain.md` | Thông báo, tuỳ chọn thông báo | Sửa `backend/src/notifications/` | có |
| `docs/domains/upload/domain.md` | Tải ảnh Cloudinary | Sửa `backend/src/upload/` | có |
| `docs/domains/fraud/domain.md` | Bộ luật điểm tin đăng ảo, đánh giá ảo | Sửa `backend/src/fraud/` | có |
| `docs/domains/analytics/domain.md` | Ước lượng giá, tiện ích quanh, geocode, Gemini | Sửa `backend/src/analytics/` | có |
| `docs/domains/recommendation/domain.md` | Gợi ý phòng bằng cosine similarity | Sửa `backend/src/recommendation/` | có |
| `docs/domains/admin/domain.md` | Duyệt tin, duyệt đánh giá, báo cáo, khoá người dùng | Sửa `backend/src/admin/` | có |

## Giao diện

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| `docs/frontend/README.md` | Chỉ mục tài liệu giao diện: thứ tự đọc, chỗ nào ghi cái gì, trạng thái hiện tại của `frontend/` | Bắt đầu làm một màn mới | có |
| `docs/frontend/conventions.md` | Quy ước Next.js App Router, Zustand, TanStack Query, Tailwind, shadcn | Viết màn mới | có |
| `docs/frontend/screen-map.md` | Bản đồ màn `SCR-<MODULE>-NN` ↔ route ↔ module backend | Cần biết màn nào gọi API nào | có |
| `frontend/src/app/` (code) | Route tiếng Việt: `/`, `/rooms`, `/post`, `/dashboard`, `/chat`, `/profile`, `/admin/*` | Sửa màn | — |

## Quy trình

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| `docs/pitfalls/README.md` | Chỉ mục sổ lỗi | Trước khi sửa lỗi | có |
| `docs/pitfalls/backend.md` | Lỗi hay gặp ở Nest và Prisma | Sửa backend | có |
| `docs/pitfalls/frontend.md` | Lỗi hay gặp ở Next và TanStack | Sửa frontend | có |
| `docs/pitfalls/database.md` | Lỗi migration, Prisma, schema lệch | Chạm CSDL | có |
| `docs/pitfalls/security.md` | JWT, mật khẩu, dữ liệu cá nhân | Sửa xác thực, phân quyền | có |
| `docs/pitfalls/business.md` | Lỗi nghiệp vụ đã từng gặp | Sửa luồng có tiền, đánh giá | có |
| `docs/pitfalls/dev-env.md` | Lỗi máy local, Docker, Node | Dựng môi trường | có |
| `docs/pitfalls/docs.md` | Lỗi viết tài liệu, link hỏng | Sửa `docs/` | có |

## Tiến độ

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| `docs/progress/README.md` | Luật cập nhật tiến độ | Mở phiên | có |
| `docs/progress/todo/` | Việc cần làm và đang làm của từng khu vực | Chọn việc tiếp theo | có |
| `docs/progress/update-rules.md` | Mẫu mục "đã làm", cách xoá dòng trong todo | Trước khi báo xong, trước khi commit | có |
| `docs/progress/todo/README.md` | Chỉ mục file todo theo khu vực | Chọn việc | có |
| `docs/progress/todo/backend.md` | Việc cần làm ở backend; **nơi cấp số `ENG-`** và `API-` | Làm backend | có |
| `docs/progress/todo/frontend.md` | Việc cần làm ở frontend (`WEB-`) | Làm frontend | có |
| `docs/progress/todo/docs.md` | Việc tài liệu (`DOC-`) | Viết tài liệu | có |
| `docs/progress/done/README.md` | Bảng đặt tên file "đã làm" theo `backend/`, `frontend/`, `docs/` | Ghi xong việc | có |
| `docs/progress/pending/README.md` | Câu hỏi chờ chủ dự án chốt; **nơi cấp số `LC-`** | Cần người quyết | có |
| `docs/progress/pending/tech.md` | Câu hỏi kỹ thuật `LC-001`…`LC-006` | Chọn việc kỹ thuật | có |
| `docs/progress/pending/product.md` | Câu hỏi sản phẩm `LC-007`…`LC-012` | Chọn hướng sản phẩm | có |

## Đề xuất

| File | Mục đích | Đọc khi | Trạng thái |
|---|---|---|---|
| `docs/proposals/features-roadmap.md` | 4 đợt tính năng mở rộng ngoài CRUD; mỗi tính năng có mã `FR-…`, bài toán, luồng, bảng/API thêm, mã `BR` mới, màn, độ lớn | Chọn tính năng tiếp theo | có |
| `docs/agent-start/web.md`, `docs/agent-start/api.md` | Tệp khởi động ngắn cho agent (luật cứng, lệnh kiểm), sinh bằng `tools/gen-agent-start.ts` | Mở phiên làm việc | có |
| `tools/gen-agent-start.ts` | Sinh hai tệp trên từ `AGENTS.md` gốc và `AGENTS.md` khu vực; `--check` để CI phát hiện bản cũ | Sửa luật khu vực | có |
| `tools/check-docs.ts` | Kiểm tài liệu: link tương đối, khối tóm tắt, trần dòng, mã việc trùng, ngày trong tiến độ; `--quiet` chỉ in lỗi | Trước khi commit tài liệu | có |

`packages/` mới có khung: `packages/AGENTS.md` (luật) và `packages/README.md` (kế hoạch tạo gói, thứ tự chuyển). Chưa có mã, chưa có workspace (ADR-001, ADR-006, `ENG-008`).

## Đường dẫn đọc thêm

- Agent mới: `AGENTS.md` gốc → `AGENTS.md` khu vực → [business-rules.md](business-rules.md) → file todo khu vực → tài liệu miền đúng module.
- Người mới: [tech-stack.md](tech-stack.md) → [architecture/system-overview.md](architecture/system-overview.md) → [architecture/data-model.md](architecture/data-model.md) → [architecture/decisions.md](architecture/decisions.md).
