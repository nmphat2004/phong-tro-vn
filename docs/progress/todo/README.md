# Cần làm

> **Tóm tắt:** Việc còn làm của dự án, chia ba file khu vực (`backend`, `frontend`, `docs`); bảng dưới là các việc phải làm trước khi có người thuê thật. Mỗi dòng một mã `<TIỀN TỐ>-NNN`, chi tiết ở file khu vực.
> **Đọc khi:** Mở phiên mới để chọn việc, hoặc kiểm việc mình sắp làm đã có người nhận chưa.
> **Không cần đọc nếu:** Đã có mã việc và đang đọc file khu vực của nó.

Luật nhận việc, đóng việc, giới hạn dòng: [update-rules.md](../update-rules.md).

## 1. Ưu tiên ngay (cả dự án)

Chỉ ghi mã và một dòng; chi tiết ở file khu vực. Xong thì xóa dòng ở đây. Thứ tự theo mức chặn: việc nào làm dữ liệu sai với người thuê thật thì lên trước.

| Mã | Việc | Ai |
|---|---|---|
| — | Không còn việc code mở. 46/46 dòng ở `backend.md` (41) và `frontend.md` (5) đã đóng theo `LC-014`; phần ghi chú còn lại là ngoài phạm vi repo (8 dòng) hoặc chờ quyết định sản phẩm (`LC-009`: SMS) | — |

## 2. Khu vực và file

| File | Khu vực | Tiền tố | Việc đang có |
|---|---|---|---|
| [backend.md](backend.md) | `backend/src`, Prisma, Socket.io, Docker local | `ENG`, `API` | 0 đang mở (41 đã đóng) |
| [frontend.md](frontend.md) | `frontend/src`, route, component | `WEB` | 0 đang mở (5 đã đóng) |
| [docs.md](docs.md) | `docs/`, `tools/` | `DOC` | 0 |

## 3. Liên quan

- Nợ kỹ thuật đã xác minh thêm ở [docs/architecture/data-model.md](../../architecture/data-model.md) mục 4 và [system-overview.md](../../architecture/system-overview.md) mục 7. Hai tài liệu đó chỉ dẫn lại mã đang dùng ở file todo khu vực; mã cũ lệch nghĩa bị thay hết (`PIT-704`).
- Việc tính năng mới (ngoài sửa nợ) lấy từ [features-roadmap.md](../../proposals/features-roadmap.md), đợt 1 trước.
- Câu hỏi chờ chốt: [pending/tech.md](../pending/tech.md), [pending/product.md](../pending/product.md).
