# Chờ chốt

> **Tóm tắt:** Câu hỏi cần chủ dự án quyết, chia hai loại: kỹ thuật ([tech.md](tech.md)) và nghiệp vụ ([product.md](product.md)). Mỗi câu có mã `LC-NNN`, một đề xuất kèm lý do, và "ảnh hưởng" khi chưa chốt.
> **Đọc khi:** Mở phiên mới (đọc nhanh câu chưa chốt), hoặc khi một việc todo đang chặn bởi mã `LC-…`.
> **Không cần đọc nếu:** Chỉ đọc code để trả lời câu hỏi kỹ thuật.

Agent **không tự quyết** câu ở hai file này. Việc bị chặn thì ghi mã `LC-…` trong cột "Điều kiện" của todo và ghi `// TODO(LC-…): …` trong code.

## 1. Trạng thái

| Trạng thái | Nghĩa |
|---|---|
| `chờ chốt` | Chưa có câu trả lời; việc phụ thuộc đang chờ |
| `đã chốt` | Chủ dự án trả lời; ghi câu trả lời ngay dưới dòng, kèm mã `ADR-NNN` nếu là quyết định kiến trúc (thêm vào [decisions.md](../../architecture/decisions.md)) |
| `hoãn` | Đã biết trả lời nhưng làm sau; ghi mốc ("trước khi mở công khai") |

Chốt câu nào thì sửa trạng thái **trong cùng commit** với việc bỏ chặn, và mở việc todo tương ứng.

## 2. File

| File | Loại câu hỏi | Mã |
|---|---|---|
| [tech.md](tech.md) | Công nghệ, thư viện, kiến trúc, hạ tầng | LC-001…LC-006 |
| [product.md](product.md) | Nghiệp vụ, pháp lý, chính sách với người thuê và chủ phòng | LC-007…LC-012 |

## 3. Giới hạn

Mỗi file ≤ 300 dòng. Mỗi câu ≤ 10 dòng: câu hỏi, hoàn cảnh (dẫn file dòng nếu có), đề xuất, ảnh hưởng, mã việc bị chặn. Không chép thảo luận dài; cần thì link sang tài liệu liên quan.
