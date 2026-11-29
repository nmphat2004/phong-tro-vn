# Sổ lỗi — Môi trường dev và git

> **Tóm tắt:** Bẫy trên máy Windows PowerShell 5.1 của dự án: `&&` không chạy, tiếng Việt qua pipe vỡ dấu, `git add -A` cuốn thay đổi chưa commit của người khác, nhiều agent dùng chung working tree, mật khẩu Docker hardcode. Mỗi dòng có cách tránh đã dùng được trong repo này.
> **Đọc khi:** Chạy lệnh trên Windows, chạy git, dựng Docker local, hoặc agent khác đang cùng sửa repo.
> **Không cần đọc nếu:** Đọc code để trả lời câu hỏi, không chạy lệnh.

Cách ghi dòng mới và bậc thi hành: [README.md](README.md). Mã trong dải `PIT-601…699`. Luật git của dự án: [git.md](../conventions/git.md).

## PowerShell 5.1

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-601 | Nối lệnh bằng `&&` (cú pháp bash/PowerShell 7) trong lệnh chạy trên PowerShell 5.1 | Lệnh dừng với `The token '&&' is not a valid statement separator`; phần sau `&&` không chạy, dễ tưởng đã chạy đủ | Nối bằng `;` (`cd backend; npm run build; npm run lint`); muốn dừng khi lỗi thì dùng `if ($?) { … }` | `AGENTS.md:73` (luật dự án); [coding-rules.md](../conventions/coding-rules.md) mục 7 | ghi | 0 |
| PIT-602 | Đưa chuỗi tiếng Việt qua pipe/`echo`/`Out-File` (ví dụ thân commit, nội dung file, ghi log) | Console dùng code page 8-bit làm mất dấu (`Phòng trọ` → `Ph?ng tr?`); file sinh ra hỏng nội dung. **Biến thể hay dính hơn:** `… \| Out-File -Encoding utf8` trên PS 5.1 ghi UTF-8 **có BOM**, nên thân commit vào git với 3 byte `EF BB BF` ở đầu — `git log --oneline` hiện ký tự lạ trước `feat(...)`, và mọi công cụ đọc tiêu đề commit (CI, changelog) phải tự cắt BOM | Viết file bằng **tool `write`** (không phải PowerShell) cho mọi nội dung có tiếng Việt, kể cả thân commit; nếu buộc dùng PowerShell thì `[System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding $false))` để **không** có BOM. Kiểm lại bằng `git cat-file commit HEAD \| Select-Object -Skip 4 -First 1` — dòng đầu phải bắt đầu ngay bằng `feat(...)` | `AGENTS.md:99`; [git.md](../conventions/git.md) mục 3; commit `34601a9` (tiêu đề dính BOM vì `Out-File -Encoding utf8`) | ghi | 2 |
| PIT-603 | Dùng `Get-Content`/`Measure-Object -Line` để đếm dòng file có dòng trống cuối, hoặc `Select-String` để đọc file nguồn lớn thay vì đọc theo dải | Số dòng lệch 1–2 so với số trong tài liệu (ví dụ `rooms.service.ts` từng ghi 1.820 còn `system-overview.md` ghi 1.883); đọc cả file lớn tốn ngữ cảnh | Đếm bằng `(Get-Content <file>).Count`; đọc file lớn theo dải dòng hoặc `Select-String -Pattern` để tìm symbol rồi đọc đúng đoạn | Chênh số dòng đã thấy giữa [system-overview.md](../architecture/system-overview.md) và đo thật | ghi | 1 |

## Git và nhiều agent chung working tree

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-604 | `git add -A` / `git add .` khi working tree đang có thay đổi chưa commit của chính mình hay người khác | Cuốn cả file người khác (hoặc `.env` lỡ tạo) vào commit của mình; khó lùi vì đã đẩy lên | Stage theo tên file: `git add backend/src/rooms/rooms.service.ts`; trước khi commit chạy `git status --short` và đối chiếu danh sách muốn commit | `AGENTS.md:96`; [git.md](../conventions/git.md) mục 2 | ghi | 0 |
| PIT-605 | `git stash`/`git reset`/`git checkout`/`git switch` khi có agent khác đang dùng chung working tree | Xóa hoặc trộn công việc chưa commit của người khác; mất thay đổi không khôi phục được | Không stash/reset/clean; đổi nhánh bằng worktree riêng (`git worktree add`); cần so sánh thì dùng `git diff -- <file>` | `AGENTS.md:96`; [git.md](../conventions/git.md) mục 2 | ghi | 0 |
| PIT-606 | Commit khi chưa `git status` — lúc viết bộ tài liệu này, repo có 8 file sửa chưa commit của chủ dự án (`schema.prisma`, `chat.*`, `rooms.*`, `axios.ts`…) và một thư mục migration `??` | Commit "dọn dẹp" cuốn các file dở dang đang trong tay người khác, làm hỏng nhánh tính năng của họ | Đầu phiên chạy `git status --short` và ghi lại danh sách phần chưa commit không phải của mình; không chạm tới trong suốt phiên | `git status --short` khi viết tài liệu (8 file ` M`, 1 thư mục `??`, 4 file `??` mới) | ghi | 1 |

## Docker và CSDL local

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-607 | `docker-compose.yml` chỉ dựng `postgres` nhưng `README.md:167` nói "starts PostgreSQL, Redis, the NestJS backend, and the Next.js frontend" | Người mới chạy `docker compose up -d` rồi tưởng cả hệ thống chạy, trong khi chỉ có CSDL lên; Redis chỉ dựng sẽ thấy "không kết nối được" | Sửa README theo `docker-compose.yml` thật (`DOC-003`); hoặc thêm service backend/frontend vào compose khi có Dockerfile chạy được | `docker-compose.yml` (một service `postgres`); `README.md:167` | ghi | 0 |
| PIT-608 | Chạy `prisma migrate dev` trên CSDL đã có dữ liệu thật (hoặc kéo xuống) để giải lệch schema | Prisma có thể đề nghị reset và xóa dữ liệu; dữ liệu người thuê mất | Trên CSDL có dữ liệu chỉ dùng `migrate deploy`; lệch schema thì tạo migration tay từ `migrate diff` (`API-001`), thử trên CSDL tạm trước | `backend/README.md` (khung); [data-model.md](../architecture/data-model.md) mục 4 cuối | ghi | 0 |
| PIT-609 | Tin vào `schema.prisma` là CSDL đã có đủ cột/bảng | Chạy dev thấy lỗi `passwordResetCode is not a function` / thiếu cột `googleId` chỉ vì migration chưa có; tốn thời gian sửa sai chỗ | Kiểm bằng `npx prisma migrate diff` trước khi thêm tính năng chạm bảng mới (`ENG-002`, `PIT-302`) | `backend/prisma/schema.prisma` vs `backend/prisma/migrations/` | ghi | 0 |

## Ghi chú

- Ba dòng PIT-603, PIT-606, PIT-609 có "Gặp lại" ≥ 1 vì chính phiên viết tài liệu này gặp. Khi `ENG-007` (CI) và `DOC-002` (check-docs) xong, các dòng liên quan độ dài và link chuyển lên `máy:`.
