# Luật cập nhật tiến độ cho mọi agent

> **Tóm tắt:** Quy trình bắt buộc trước và sau mỗi việc: ghi `(đang làm: <agent>)` vào dòng todo, khi xong thêm mục ở đầu `done/` và **giữ dòng todo, gạch đầu dòng + `**Đã đóng**`** (không xoá — xem `LC-014`), đưa câu hỏi sang `pending/`. Không ghi ngày tháng; mã việc `<TIỀN TỐ>-NNN` với `ENG`, `WEB`, `DOC`, `API`.
> **Đọc khi:** Mở phiên mới sắp sửa code hoặc tài liệu; trước khi báo xong; trước khi commit.
> **Không cần đọc nếu:** Chỉ đọc code để trả lời câu hỏi, không sửa gì.

Áp dụng cho mọi AI viết code hoặc tài liệu trong repo này (Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Google Antigravity, Kiro) và cả người. **Chưa cập nhật tiến độ thì chưa được báo xong, chưa được commit.**

Ba thư mục cần giữ đúng: [todo/](todo/README.md) (cần làm), [done/](done/README.md) (đã làm), [pending/](pending/README.md) (chờ chủ dự án chốt). Bảng khu vực và tiền tố ở [README.md](README.md).

**Không ghi ngày tháng** vào tên file, tiêu đề mục hay dấu "đang làm": git đã ghi thời gian của từng commit. Không ghi "hôm nay", "tuần này", `dd/mm/yyyy`.

## 1. Chọn đúng file

- Xác định **khu vực** của việc theo bảng ở [README.md](README.md): backend (`ENG`/`API`) → [todo/backend.md](todo/backend.md); web (`WEB`) → [todo/frontend.md](todo/frontend.md); tài liệu và công cụ (`DOC`) → [todo/docs.md](todo/docs.md).
- Việc chạm nhiều khu vực: ghi ở khu vực chính, cột ghi chú nêu khu vực liên quan. Không chép một dòng việc sang hai file.
- Khu vực chưa có file: tạo file theo khuôn file có sẵn, thêm một dòng vào bảng [README.md](README.md) mục 1 và mục 2.

## 2. Mã việc

- Mỗi việc có mã `<TIỀN TỐ>-<số 3 chữ số>`: `ENG-001`, `WEB-006`, `DOC-002`, `API-001`. Tiền tố theo bảng ở [README.md](README.md) mục 2.
- Việc mới lấy số kế tiếp **lớn nhất từng có** trong file và trong `done/` (kể cả việc đã xong). Không dùng lại mã, không đánh lại số.
- Lấy số nhanh bằng grep: `Select-String -Path docs\progress\*\*.md -Pattern 'ENG-\d+'` rồi nhìn số lớn nhất.
- Ghi mã trong comment code (`// TODO(ENG-005): …`), trong mục done (`Còn lại: … (WEB-004)`), ở tên nhánh và trong commit.

## 3. Khi bắt đầu một việc

1. Đọc bảng "Ưu tiên ngay" ở [todo/README.md](todo/README.md) và file todo của khu vực mình sắp làm.
2. Việc đã có dòng: thêm `(đang làm: <agent>)` vào ô "Việc". Dòng đã có tên agent khác thì không làm trùng; hỏi chủ dự án.
3. Việc chưa có: thêm dòng mới vào file khu vực, kèm `(đang làm: …)`, đủ cột theo bảng của file đó.
4. Chạy `git status` ở `D:\vscode\phong-tro-vn` và nhận diện phần chưa commit có sẵn của người khác (xem [pitfalls/dev-env.md](../pitfalls/dev-env.md) PIT-606).

## 4. Khi xong một việc (trước khi báo xong và trước khi commit)

1. **done:** thêm một mục ở **đầu** file `done/<khu vực>/<module>.md` của module hoặc màn vừa làm (`done/backend/rooms.md`, `done/frontend/chat.md`; tạo file nếu chưa có, theo khuôn và bảng đặt tên ở [done/README.md](done/README.md)), theo mẫu ở mục 6.
2. **todo:** **giữ dòng** của việc vừa xong, gạch đầu dòng bằng `~~…~~` và thêm `**Đã đóng**`; phần chi tiết (mã `AC-`/`BR-`, lệnh kiểm, commit) đặt ở `done/` và dẫn link từ dòng đó. Mới xong một phần thì bỏ chữ "đang làm", thêm `**Đã đóng**` cho phần đã xong và ghi rõ phần còn lại. Việc phát sinh, việc dở, lỗi phát hiện mà chưa sửa: thêm dòng mới có mã và điều kiện bắt đầu.
   - **Vì sao giữ dòng thay vì xoá** (`LC-014`): dòng đã đóng còn giá trị tra cứu — nó cho biết việc đó **đã từng được xét** và đã làm, nên phiên sau không mở lại cùng câu hỏi. Việc đã xong hoàn toàn mà không còn gì để làm tiếp thì ghi `**Đã đóng**`; việc còn phần **ngoài phạm vi repo** (cấu hình hosting, ≥2 instance thật, dữ liệu thật) hoặc **chờ quyết định sản phẩm** (`LC-NNN`) thì ghi rõ nhóm đó để không bị hiểu là còn việc code.
   - Hệ quả cần biết: file todo sẽ có nhiều dòng đã đóng, nên **"còn việc gì" đọc bằng cách lọc dòng chưa có `**Đã đóng**`**, không đọc bằng cách nhìn số dòng.
3. **pending:** câu hỏi cần chủ dự án quyết (nghiệp vụ, công nghệ, thêm thư viện, pháp lý) ghi vào file đúng loại trong [pending/](pending/README.md) với mã `LC-NNN` và một đề xuất. Không tự quyết thay chủ dự án.
4. **File theo khu vực:**
   - Màn web: cập nhật dòng của màn trong [screen-map.md](../frontend/screen-map.md) (cột ghi chú, không đổi mã `SCR-…` đã cấp).
   - Thêm, đổi hay bỏ một thư viện, image, công cụ: sửa [tech-stack.md](../tech-stack.md).
   - Đổi bảng, cột, ràng buộc Prisma: sửa [data-model.md](../architecture/data-model.md).
5. **Bài học:** việc có sửa lỗi (backend, giao diện, dữ liệu, bí mật, lệnh chạy, lỗi agent tự gây rồi tự sửa) thì mở tệp của khu vực trong [pitfalls/](../pitfalls/README.md):
   - Kiểu lỗi chưa có dòng: thêm một dòng `PIT-NNN` vào đúng mục, đủ bảy cột, cột "Thi hành" ghi bậc hiện tại.
   - Đã có dòng: tăng "Gặp lại" lên 1, ghi thêm nguồn. "Gặp lại" ≥ 2 mà còn `ghi` thì leo bậc trong lần sửa này (viết test tái hiện hoặc luật máy); lớn quá thì thêm việc vào todo.
   - Lỗi do gõ nhầm một lần, không có bài học dùng lại được thì bỏ qua.

Thay đổi trong `docs/progress/` nằm **cùng commit** với code của việc đó.

## 5. Giới hạn file

- Mỗi file todo, pending: ≤ 300 dòng. Vượt thì tách theo nhóm con (ví dụ `todo/backend.md` → `todo/backend-rooms.md`) và sửa bảng file ở README của thư mục.
- Mỗi file done: ≤ 400 dòng. Vượt thì tách theo module hoặc nhóm con và sửa bảng ở [done/README.md](done/README.md).
- Mỗi mục done ≤ 8 dòng; danh sách mã dài thì ghi dải (`PIT-101…105`) thay vì liệt kê từng mã.

## 6. Mẫu một mục done

```markdown
### <tiêu đề ngắn> (<agent>)

- Việc: <làm gì, một hai câu>
- Mã: <ENG-…/WEB-…; SCR-…, FR-…, BR-…, PIT-… liên quan>
- File: `<đường dẫn chính>`, `<đường dẫn chính>`
- Kiểm: <lệnh đã chạy và kết quả, ví dụ `npm run build` + `npm run lint` trong `backend/` đạt>
- Commit: `<hash>` (hoặc "chưa commit")
- Còn lại: <việc chưa xong, mã todo mới> (bỏ dòng này nếu không có)
```

## 7. Mẫu một dòng todo

Cột theo bảng của từng file. Bảng tối thiểu bốn cột:

| Mã | Việc | Điều kiện bắt đầu | Ghi chú |
|---|---|---|---|
| WEB-002 | Tách `rooms/[id]/page.tsx` (847 dòng) thành component con | Ngay; chặn mọi thay đổi khác trên màn chi tiết | Liên quan `PIT-203` |

## 8. Không được làm

- Không báo xong, không ghi done khi lệnh kiểm còn lỗi. Việc dở thì để lại todo kèm lý do.
- Không sửa hay xóa mục cũ của agent khác trong done; phát hiện sai thì thêm mục mới ghi rõ là đính chính.
- Không chép mô tả tính năng dài vào file tiến độ; ghi mã và link.
- Không ghi mật khẩu, khóa, token, nội dung `.env` (kể cả `backend/.env`, `backend/.env.supabase`, `frontend/.env.local`).
- Không tự đổi trạng thái một câu hỏi trong `pending/` sang "đã chốt" khi chủ dự án chưa trả lời.

## 9. Văn phong

Tiếng Việt có dấu, câu ngắn, một ý một câu. Đường dẫn, lệnh, mã đặt trong dấu `` ` ``. Không ghi ngày tháng; đường dẫn tương đối cho link nội bộ repo.
