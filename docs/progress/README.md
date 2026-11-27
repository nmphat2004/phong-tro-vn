# Tiến độ

> **Tóm tắt:** Ba thư mục giữ trạng thái công việc: `todo/` (cần làm), `done/` (đã làm), `pending/` (chờ chủ dự án chốt). Mỗi việc một mã `<TIỀN TỐ>-NNN`; mỗi dòng chỉ ghi việc, không ghi ngày.
> **Đọc khi:** Mở phiên làm việc mới, nhận một việc, hoặc cần biết việc gì đang ưu tiên.
> **Không cần đọc nếu:** Chỉ đọc code để trả lời một câu hỏi.

Luật nhận việc, đóng việc, giới hạn độ dài: [update-rules.md](update-rules.md). Dự án có một người làm chính cộng các agent; không có nhiều khu vực như NEO nên chỉ ba file todo và hai file pending.

## 1. Bản đồ thư mục

| Thư mục | Nội dung | Giới hạn |
|---|---|---|
| [todo/](todo/README.md) | Việc còn làm, chia theo khu vực; có bảng "Ưu tiên ngay" | mỗi file ≤ 300 dòng |
| [done/](done/README.md) | Việc đã xong, mỗi module/màn một file; mục mới ở đầu file | mỗi file ≤ 400 dòng |
| [pending/](pending/README.md) | Câu hỏi chờ chủ dự án chốt (`LC-NNN`), chia tech và product | mỗi file ≤ 300 dòng |

Tệp [handoff.md](handoff.md) ở gốc thư mục này là **bàn giao một lần** cho người/agent tiếp nhận: luật bắt buộc, file không được chạm, lệnh kiểm, việc còn lại. Dùng xong thì xoá, không phải nguồn luật lâu dài.

## 2. Khu vực và tiền tố mã

| File | Khu vực | Tiền tố | Ví dụ |
|---|---|---|---|
| [todo/backend.md](todo/backend.md) | `backend/src`, Prisma, Socket.io, `docker-compose.yml` | `ENG` | `ENG-001` tách `rooms.service.ts` |
| [todo/frontend.md](todo/frontend.md) | `frontend/src`, route, component | `WEB` | `WEB-001` tách nhãn tiếng Việt |
| [todo/docs.md](todo/docs.md) | `docs/`, `tools/`, luật agent | `DOC` | `DOC-002` script kiểm tài liệu |
| [todo/backend.md](todo/backend.md) (mục CSDL) | bảng, cột, migration, kiểu tiền trong CSDL | `API` | `API-001` đồng bộ migration |

`API` dùng cho việc chạm dữ liệu và hợp đồng API (schema, migration, kiểu DTO trả ra). Việc code trong module backend dùng `ENG`; một việc có cả hai mặt thì ghi ở một chỗ, mã chính, cột ghi chú nêu mặt còn lại.

## 3. Không có trong bộ tài liệu này

- Không dùng mã kiểu `WEB-004` của NEO hay mã SRS `FR-…-0503-…`: repo này không có SRS, mã tự đánh theo module ([docs-rules.md](../conventions/docs-rules.md) mục 3).
- Không có bảng người phụ trách nhiều người. Ai đang làm ghi trong dòng todo bằng `(đang làm: <agent>)`.
- Không có `todo.md`, `done.md`, `pending-decisions.md` gộp ở gốc thư mục này.
