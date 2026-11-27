# Luật viết tài liệu

Áp dụng cho mọi file `.md` trong repo, trừ file sinh tự động và `README.md` của framework. Luật code ở [coding-rules.md](coding-rules.md), luật tiến độ ở [../progress/update-rules.md](../progress/update-rules.md), chỉ mục mọi tài liệu ở [../README.md](../README.md).

Mục tiêu: người và agent đọc ít mà vẫn đủ, tìm luật ở đúng một chỗ, không phải mở file dài khi không cần.

## 1. Khối tóm tắt đầu file

File `.md` dài hơn 150 dòng mở đầu bằng khối tóm tắt 3–5 dòng, đặt ngay sau tiêu đề `# …`, có một dòng trống trước và sau:

```markdown
# Tên tài liệu

> **Tóm tắt:** <một hai câu: file nói gì>
> **Đọc khi:** <việc nào cần đọc file này>
> **Không cần đọc nếu:** <trường hợp bỏ qua được>
> **Mục chính:** <tùy chọn: các mục hay tra>
```

- Ba nhãn đầu bắt buộc; dòng thứ 4–5 tùy chọn (`**Mục chính:**`, `**Nguồn:**`).
- Mỗi dòng một hai câu ngắn. Không nhắc lại nội dung chi tiết của file.
- File ngắn hơn không cần khối, nhưng đoạn đầu vẫn nói file dùng để làm gì.
- File sinh tự động không sửa tay; cần tóm tắt thì sửa script sinh trong `tools/`.

## 2. Một nguồn cho mỗi luật

- Dự án **không có SRS**. Nguồn sự thật chia ba tầng, không chép chéo:
  - Quyết định kiến trúc và công nghệ: [../architecture/decisions.md](../architecture/decisions.md) (`ADR-NNN`).
  - Nghiệp vụ của một module: `docs/domains/<module>/domain.md` (luồng, API, trạng thái, `FR-<MODULE>-NNN`).
  - Quy tắc nghiệp vụ dùng chung nhiều module: [../business-rules.md](../business-rules.md) (`BR-<MODULE>-NNN`).
- Mỗi luật viết đầy đủ ở đúng một file. Nơi khác dẫn link và mã, cùng lắm thêm một dòng tóm tắt.
- Bảng nguồn luật cho agent ở [agent-instructions.md](agent-instructions.md) mục 1. Luật chung ở `AGENTS.md` gốc, luật riêng khu vực ở `AGENTS.md` con.
- Bản rút gọn được phép (vì công cụ chỉ tự nạp file đó): `.github/copilot-instructions.md`, `.cursor/rules/phongtro.mdc`, một dòng mỗi khu vực trong `AGENTS.md` gốc. Đổi nguồn thì sửa bản rút gọn trong cùng commit.
- Code hiện thực khác tài liệu là **lỗi hay gặp** ([../pitfalls/docs.md](../pitfalls/docs.md)): sửa code hoặc ghi nợ kỹ thuật, không sửa im lặng cho khớp.

## 3. Ghi mã truy vết

- Mã dùng trong repo: `BR-<MODULE>-NNN` (quy tắc nghiệp vụ), `AC-<MODULE>-NNN` (tiêu chí chấp nhận để test bám), `SCR-<MODULE>-NN` (màn hình), `FR-<MODULE>-NNN` (tính năng), `ADR-NNN` (quyết định), mã việc `ENG-NNN` / `WEB-NNN` / `DOC-NNN`, mã lỗi `PIT-NNN`.
- `<MODULE>` là tên module viết hoa theo [naming.md](naming.md) mục 4: `AUTH`, `USER`, `ROOM`, `REVIEW`, `CHAT`, `NOTIFY`, `UPLOAD`, `FRAUD`, `ANALYTICS`, `RECO`, `ADMIN`, cộng nhóm xuyên module `MONEY`, `LEASE`, `DATA`, `PRICE`.
- Số đánh tuần tự trong từng loại mã của từng module, không tái sử dụng số đã bỏ; lấy số kế tiếp lớn nhất đang có (grep ở `docs/`).
- Đổi số hay đổi nghĩa của một mã đã có người dẫn: thêm dòng ghi chú ở `docs/architecture/decisions.md`, không sửa im lặng.
- Mã mới cấp ở đâu: `BR` → [../business-rules.md](../business-rules.md) hoặc `docs/domains/<module>/domain.md`; `FR`, `AC` → `domain.md`; `SCR` → [../frontend/screen-map.md](../frontend/screen-map.md); `ADR` → [../architecture/decisions.md](../architecture/decisions.md). Mã trong code phải có dòng định nghĩa tương ứng trong `docs/`.

## 4. Độ dài, tên file, ngày tháng

- Trần markdown: 1.800 dòng. Gần trần thì tách theo phần (`domain.md` + `domain-<phần>.md`).
- File luật cho agent: `AGENTS.md` gốc ≤ 300 dòng, `AGENTS.md` con ≤ 60 dòng (chỉ luật, lệnh, bẫy riêng của khu vực, không chép luật chung); `.github/copilot-instructions.md` và `.cursor/rules/phongtro.mdc` ≤ 80 dòng.
- File tiến độ: todo, pending ≤ 300 dòng; done ≤ 400 dòng ([../progress/update-rules.md](../progress/update-rules.md) mục 5).
- Tên file tiếng Anh, kebab-case (`money-rules.md`, `data-model.md`). Không ghi ngày vào tên file, tên thư mục hay tiêu đề; git đã lưu thời gian commit.
- Trong `docs/progress/` không ghi ngày `dd/mm/yyyy`.
- Văn phong: tiếng Việt có dấu, câu ngắn, một ý một câu, đường dẫn và lệnh trong dấu `` ` ``.

## 5. Thêm, đổi tên, xóa tài liệu

- Thêm tài liệu: thêm một dòng vào [../README.md](../README.md) (đường dẫn, mục đích, đọc khi nào) trong cùng commit.
- Đổi tên hoặc xóa: sửa mọi link trỏ tới file đó; tự kiểm link bằng lệnh ở mục 6.
- Link dùng đường dẫn tương đối. Tên file đúng hoa thường (Windows mở được nhưng GitHub không). Link tới thư mục Next.js có dấu ngoặc như `src/app/(main)/` viết trong dấu backtick, không thành link.
- Câu viết sau bảng phải cách bảng một dòng trống, nếu không sẽ hiện thành một hàng của bảng.
- Bảng nhiều cột thì mọi hàng phải đủ số cột; ô trống ghi `—`.
- Không chép dài code vào tài liệu: trích 3–10 dòng và ghi đường dẫn `file:line`.

## 6. Kiểm tài liệu

`node tools/check-docs.ts` chạy từ gốc repo, kiểm: link tương đối trỏ tới file có thật, file trên 150 dòng có khối tóm tắt (mục 1), trần dòng ở mục 4, mã việc bị định nghĩa hai lần (mục 3), ngày `dd/mm/yyyy` trong `docs/progress/`. `--quiet` chỉ in lỗi; exit code 1 khi có lỗi.

- Bảng cố ý liệt kê file **chưa tạo** (bảng "Chỉ mục" ở [../progress/done/README.md](../progress/done/README.md)) thì bọc bằng `<!-- check-docs:links-ignored -->` và `<!-- /check-docs:links-ignored -->`.
- Script báo lỗi thì sửa tài liệu, không thêm ngoại lệ vào script.
- Phần script không kiểm được, người sửa tự xem: mở file vừa sửa đọc lại (dấu tiếng Việt, bảng đủ cột), câu sau bảng cách một dòng trống.
