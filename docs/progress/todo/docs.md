# Cần làm — tài liệu và công cụ

> **Tóm tắt:** Bộ tài liệu `docs/` và `tools/` đã xong đợt 1: chỉ mục, kiến trúc, quy ước, 11 tài liệu miền, tài liệu giao diện, sổ lỗi, tiến độ, roadmap, tệp khởi động cho agent và hai công cụ kiểm. File này giữ tình trạng "không còn việc mở" và các việc phát sinh.
> **Đọc khi:** Mở phiên sửa tài liệu, hoặc cần biết tài liệu nào còn thiếu.
> **Không cần đọc nếu:** Chỉ sửa code.

Luật ghi dòng và đóng việc: [update-rules.md](../update-rules.md). Luật tài liệu: [docs-rules.md](../../conventions/docs-rules.md).

## 1. Mã đang dùng

| Mã | Việc | Điều kiện | Liên quan |
|---|---|---|---|
| — | Không còn việc mở. Việc mới thì thêm dòng có mã `DOC-<NNN>` (số lớn nhất đã dùng: `DOC-007`) | — | [done/docs/agent-rules.md](../done/docs/agent-rules.md) |

## 2. Đang làm

Không có dòng nào có `(đang làm: …)`.

## 3. Ghi chú

- Đợt tài liệu 1 đã xong: `docs/architecture/` (3 file), `docs/conventions/` (5 file), sổ lỗi, tiến độ, `docs/frontend/` (3 file, gồm `README.md`), 11 `domain.md`, roadmap, `docs/agent-start/`. Mục xong ghi ở [done/docs/agent-rules.md](../done/docs/agent-rules.md).
- `tools/` có `gen-agent-start.ts` (sinh `docs/agent-start/{web,api}.md`, có `--check`) và `check-docs.ts` (kiểm tài liệu, chạy `node tools/check-docs.ts`; hiện 80 file, 0 lỗi).
- README gốc đã sửa theo hiện trạng code (`DOC-003`): chi tiết ở `PIT-701`, `PIT-702`, `PIT-703`, `PIT-705`.
- Không dùng Python (máy chủ dự án chạy Node), viết bằng TypeScript chạy trực tiếp bằng Node ≥ 22.18 (bóc kiểu) hoặc biên dịch bằng `tsc` của backend.
