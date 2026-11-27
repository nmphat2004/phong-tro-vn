# Quy trình git

Luật chung mọi khu vực. Áp dụng cho người và mọi agent. Quy ước tên nhánh và biến ở [naming.md](naming.md) mục 5.

## 1. Nhánh

- Nhánh chính là `main`. Việc mới tách từ `main` đang mới nhất.
- Khuôn tên: `<loại>/[<mã việc>-]<slug>`, slug tiếng Anh kebab-case, ≤ 5 từ.

| Loại | Dùng cho | Ví dụ |
|---|---|---|
| `feat` | Tính năng mới | `feat/ENG-001-split-rooms-service` |
| `fix` | Sửa lỗi | `fix/chat-duplicate-messages` |
| `docs` | Chỉ tài liệu | `docs/DOC-001-agent-rules` |
| `chore` | Hạ tầng, phụ thuộc, cấu hình | `chore/pin-dependencies` |
| `refactor` | Đổi cấu trúc không đổi hành vi | `refactor/reviews-qr-service` |

- Một nhánh một việc. Việc dài thì chia theo mã `ENG-NNN`/`WEB-NNN`.
- `main` chỉ nhận merge qua pull request có ít nhất một người (hoặc một agent khác) review.

## 2. Làm việc trong repo

- Nhiều agent có thể dùng chung working tree: **không** `git stash`, `git reset`, `git clean`, `git add -A`, `git add .`. Stage theo tên file.
- Không đổi nhánh (`git switch`, `git checkout`) khi working tree còn thay đổi chưa commit của người khác. Không bỏ qua hay xóa thay đổi không phải của mình.
- Trước khi bắt đầu, chạy `git status` và nhận diện phần chưa commit có sẵn; ghi vào báo cáo cuối việc những file mình không chạm.
- Cập nhật nhánh: `git fetch` rồi `git rebase origin/main`; xung đột ở file mình không sửa thì hỏi người dùng.
- Không force push. Không commit file sinh tạm: `node_modules/`, `dist/`, `.next/`, `coverage/`, `*.tsbuildinfo`, `postgres_data/`.

## 3. Commit

Khuôn dòng đầu (≤ 72 ký tự):

```
<loại>(<khu vực>/<module>): [<mã việc>] <tóm tắt>
```

- `<loại>`: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`.
- `<khu vực>`: `backend`, `frontend`, `packages`, `docs`, `ops`. `<module>`: tên module (`rooms`, `chat`) hoặc `repo` khi chạm nhiều chỗ.
- `<mã việc>` tùy chọn: `ENG-NNN`, `WEB-NNN`, `DOC-NNN`.

Thân commit bốn dòng bắt buộc:

```
Vì sao: <lỗi hoặc mục tiêu, một câu>
Làm gì: <thay đổi chính, gạch đầu dòng nếu nhiều>
Kiểm: <lệnh đã chạy và kết quả, ví dụ "backend: npm run build + lint đạt">
Mã: <BR-…, AC-…, SCR-…, ADR-… liên quan; "không có" nếu không>
```

- Tiếng Việt có dấu trong commit: ghi thân ra file tạm UTF-8 rồi `git commit -F <file>`; không pipe tiếng Việt qua PowerShell (`Out-File`/`echo` dễ làm mất dấu).
- Một commit một chủ đề. Thay đổi tài liệu của việc đó nằm cùng commit với code.
- Sửa lỗi có trong sổ lỗi thì commit ghi mã `PIT-NNN`.

## 4. Pull request

- Tiêu đề như dòng đầu commit; thân trả lời: việc gì, vì sao, ảnh hưởng dữ liệu (migration?) hay API (DTO đổi?), cách kiểm, ảnh chụp màn hình với thay đổi giao diện.
- Đính mã việc và mã nghiệp vụ liên quan.
- Có migration thì ghi rõ: đã chạy `npx prisma migrate dev`, đã seed lại; reviewer kéo về phải chạy được `npx prisma migrate deploy`.
- Có đổi biến môi trường thì cập nhật `.env.example` (khi có — `DOC-003`) và ghi trong thân PR; không ghi giá trị thật.
- Xong review: squash merge vào `main`, xóa nhánh.

## 5. Không được làm

- Commit `.env`, `.env.local`, `.env.supabase`, khóa, token, mật khẩu; kể cả trong test hay seed.
- Sửa lịch sử đã đẩy lên (amend, rebase, force push) trên nhánh người khác.
- Gộp việc không liên quan vào một commit để "cho gọn".
- Báo xong khi lệnh kiểm còn lỗi hoặc chưa cập nhật `docs/progress/`.
