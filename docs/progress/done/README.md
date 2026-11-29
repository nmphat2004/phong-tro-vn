# Đã làm

> **Tóm tắt:** Mỗi module hoặc màn một file trong từng khu vực; mục mới thêm ở **đầu** file, mẫu mục và giới hạn ở `update-rules.md`. Tên file đặt theo module, không theo ngày.
> **Đọc khi:** Cần biết đã làm gì ở một module, hoặc xem mẫu trước khi ghi mục mới.
> **Không cần đọc nếu:** Đang chọn việc mới (đọc [todo/](../todo/README.md)).

Khu vực: `backend/`, `frontend/`, `docs/`. Mục mới nhất ở trên. Mẫu mục và mẫu dòng ở [update-rules.md](../update-rules.md) mục 6.

## Chỉ mục

Bảng này liệt kê cả file chưa tạo; dòng nào trỏ vào file không tồn tại nghĩa là chưa có việc nào ghi cho module đó.

| Khu vực | File |
|---|---|
<!-- check-docs:links-ignored -->
| backend | [rooms.md](backend/rooms.md) (tìm kiếm, đăng tin, hạn mức tin, báo cáo tin, tiện ích) · [users.md](backend/users.md) (hồ sơ, đổi mật khẩu, phòng đã lưu) · [reviews.md](backend/reviews.md) (đánh giá, điểm trung bình) · [lease.md](backend/lease.md) (hợp đồng thuê, phụ lục, PDF) · [auth.md](backend/auth.md) (JWT, Google, quên mật khẩu) · [chat.md](backend/chat.md) (REST + Socket.io) · [fraud.md](backend/fraud.md) (chấm điểm tin và đánh giá) · [analytics.md](backend/analytics.md) (định giá, tiện ích quanh, geocode) · [admin.md](backend/admin.md) · [db.md](backend/db.md) (Prisma, migration, seed) · [infra.md](backend/infra.md) (Docker, CI, biến môi trường) |
| frontend | [home.md](frontend/home.md) (trang chủ, `/rooms`, lưu bộ lọc) · [room-detail.md](frontend/room-detail.md) (`/rooms/[id]`) · [post.md](frontend/post.md) (`/post`, `/post/[id]`) · [chat.md](frontend/chat.md) (`/chat`, nhãn tiếng Việt) · [dashboard.md](frontend/dashboard.md) (tin đăng, chỉ số điện nước, hàng chờ phiếu sửa chữa) · [profile.md](frontend/profile.md) · [auth.md](frontend/auth.md) (đăng nhập, đăng ký, quên mật khẩu, E2E) · [admin.md](frontend/admin.md) (`/admin/*`, hàng chờ khiếu nại) · [lease.md](frontend/lease.md) (`/lease/[contractId]`) · [ui-kit.md](frontend/ui-kit.md) (token, component `ui/`, header/footer, định dạng tiền và ngày, nhãn tiếng Việt) |
| docs | [agent-rules.md](docs/agent-rules.md) (bộ luật, tiến độ, sổ lỗi) · [architecture.md](docs/architecture.md) · [domains.md](docs/domains.md) (mục chung cho `docs/domains/`) · [frontend-docs.md](docs/frontend-docs.md) · [packages.md](docs/packages.md) (gói dùng chung) |
<!-- /check-docs:links-ignored -->

## Đặt tên file

| Khu vực | Tên file | Ví dụ |
|---|---|---|
| backend | Tên module backend; hạ tầng dùng `infra.md`, CSDL dùng `db.md` | `backend/rooms.md`, `backend/chat.md` |
| frontend | Tên nhóm màn hoặc route chính (không dấu ngoặc của route group) | `frontend/room-detail.md` |
| docs | Chủ đề tài liệu | `docs/agent-rules.md` |

Tạo file mới thì thêm vào bảng "Chỉ mục" và xóa chú "chưa tạo" nếu có. Khuôn file:

```markdown
# Đã làm — <khu vực> — <module>

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->
```

## Giới hạn

File `done/` ≤ 400 dòng; vượt thì tách theo module con và sửa bảng ở trên. Mỗi mục ≤ 8 dòng. Không xóa mục cũ; đính chính bằng mục mới ghi rõ "đính chính".
