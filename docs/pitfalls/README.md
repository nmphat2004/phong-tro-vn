# Sổ lỗi hay gặp

> **Tóm tắt:** Lỗi đã thấy thật trong repo phong-tro-vn, tách theo khu vực; mỗi dòng có hậu quả, cách tránh, nguồn (đường dẫn và dòng), bậc thi hành và số lần gặp lại. Quy tắc nghiệp vụ đúng ở `docs/business-rules.md`, không phải lỗi.
> **Đọc khi:** Mở phiên mới và sắp sửa một khu vực: chỉ mở tệp của khu vực đó theo bảng dưới; viết test; review.
> **Không cần đọc nếu:** Chỉ đọc code, không sửa gì.

## Sửa ở đâu thì đọc tệp nào

| Sửa trong | Đọc |
|---|---|
| `backend/src/**` (module, service, controller, DTO) | [backend.md](backend.md) |
| `backend/src/**/dto/`, controller nhận query tham số | [backend.md](backend.md) (mục DTO và tham số) |
| `backend/prisma/`, migration, cột và kiểu dữ liệu | [database.md](database.md); [security.md](security.md) |
| `frontend/src/**`, route, component | [frontend.md](frontend.md) |
| `.env`, `docker-compose.yml`, biến môi trường, token, OTP | [security.md](security.md) |
| Lệnh PowerShell, git, chạy dev trên Windows | [dev-env.md](dev-env.md) |
| `docs/`, `tools/` | [docs.md](docs.md) |

## Tệp

| Tệp | Nội dung |
|---|---|
| [backend.md](backend.md) | NestJS, Socket.io, logging, bắt lỗi, DTO |
| [frontend.md](frontend.md) | Next.js 16, chữ viết cứng, file quá lớn, định dạng tiền ngày |
| [database.md](database.md) | Enum, số dẫn xuất lưu sẵn, migration, ràng buộc |
| [security.md](security.md) | Bí mật trong repo, token ở localStorage, OTP |
| [business.md](business.md) | Lần làm sai quy tắc nghiệp vụ (tiền, cọc, đánh giá) — chưa ghi nhận dòng nào |
| [dev-env.md](dev-env.md) | PowerShell 5.1, tiếng Việt qua pipe, git, Docker |
| [docs.md](docs.md) | Một nguồn mỗi luật, tài liệu hứa tính năng chưa có |

## Cách ghi

- **Sửa một lỗi, hoặc review bắt được lỗi thuộc kiểu chưa có dòng nào thì thêm một dòng vào đúng tệp**, cùng commit với bản sửa (bước "Bài học" ở [update-rules.md](../progress/update-rules.md) mục 4). Lỗi đã có dòng thì không thêm dòng trùng: tăng "Gặp lại" lên 1 và ghi thêm nguồn.
- Lỗi chạm hai khu vực: ghi ở tệp của khu vực bị hỏng (ví dụ web tự tính tổng tiền là lỗi nghiệp vụ: [business.md](business.md)), tệp kia không chép.
- **Mã:** `PIT-NNN` dùng chung cả thư mục, đánh theo dải trăm cho mỗi tệp: `backend` 100–199, `frontend` 200–299, `database` 300–399, `security` 400–499, `business` 500–599, `dev-env` 600–699, `docs` 700–799. Số kế tiếp = số lớn nhất trong dải + 1; không dùng lại.
- Dòng mới đặt ở cuối bảng của mục con; chỉ tạo mục con mới khi có từ ba dòng cùng chủ đề. Giữ đủ bảy cột: Mã, Lỗi, Hậu quả, Cách tránh, Nguồn, Thi hành, Gặp lại.
- **Nguồn** phải thật: `đường/dẫn/file.ts:dòng`, mã việc, hoặc "sự cố thật trên máy dev". Ba cột Lỗi, Hậu quả, Cách tránh phải tự đủ nghĩa, không phụ thuộc nguồn có trên máy.

## Bậc thang thi hành

Bài học leo dần lên bậc mà không cần ai nhớ. Cột "Thi hành" ghi bậc hiện tại.

| Bậc | Ghi ở cột | Ai bị chặn |
|---|---|---|
| 1. Ghi chép | `ghi` | Chỉ agent có đọc sổ này |
| 2. Test tái hiện | `test` | Lỗi cũ quay lại thì test đỏ |
| 3. Luật máy | `máy: <lệnh hoặc luật>` | Mọi agent, ở hook pre-commit và CI |

- Bậc 3 cần công cụ; đã có `check-docs` (`DOC-002`), còn thiếu lint chặn độ dài và CI (`ENG-007`). Dòng nào ghi `máy:` mà lệnh chưa tồn tại thì sửa về `ghi` — không ghi lệnh tưởng tượng.
- **Khi nào leo bậc:** "Gặp lại" ≥ 2 mà còn `ghi` thì đưa lên bậc 2 hoặc 3 trong lần sửa đó; việc lớn thì thêm dòng todo có mã.
- Mã `PIT-…` đặt trong comment code khi sửa (`// PIT-201: ⋯`) để lần sau grep được.
