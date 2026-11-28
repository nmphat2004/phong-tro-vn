# Sổ lỗi — Nghiệp vụ

> **Tóm tắt:** Lần đã làm sai quy tắc nghiệp vụ (tính sai tiền, vượt giới hạn, đánh giá sai điều kiện, dữ liệu mẫu lẫn dữ liệu thật). Mục 1 ghi những điểm **đọc code thấy lệch quy tắc nhưng chưa gây sự cố thật** — chưa phải `PIT`. Mục 2 là bảng lỗi, hiện chưa có dòng nào.
> **Đọc khi:** Sửa luồng có giá, cọc, đăng tin, duyệt, đánh giá; viết test; review.
> **Không cần đọc nếu:** Sửa giao diện tĩnh hoặc tài liệu không chạm nghiệp vụ.

Quy tắc đúng (mã `BR-…`) ở [business-rules.md](../business-rules.md). Cách ghi lỗi và bậc thi hành: [README.md](README.md). Mã trong dải `PIT-501…599`.

## 1. Lệch quy tắc đã thấy khi đọc code (chưa phải lỗi đã xảy ra)

Ba điểm dưới đây là hành vi của code hiện tại khác ý đã ghi trong tài liệu. Chúng chưa thành `PIT` vì chưa có người thuê thật chạy; khi mở công khai thì chuyển thành `PIT-NNN` (hoặc sửa trước).

| Vấn đề | Code đang làm gì | Quy tắc / tài liệu nói gì | Đề xuất |
|---|---|---|---|
| "Đã thuê" bị đánh dấu giả | `reviews.service.ts:219` luôn gán `rentalVerified: true` sau khi có hội thoại | Ô "đã thuê" phải nghĩa là đã ở, không phải đã nhắn tin | `LC-007`; tách ba mức xác minh |
| Điểm gian lận có thể bị bỏ qua | `rooms.write.ts:65-69`, `:139-143` bỏ lỗi chấm gian lận, tin vẫn `AVAILABLE` | Tin điểm ≥ 60 phải vào `PENDING` (`BR-FRAUD-001`) | Sửa cùng `PIT-104` |
| Không ai duyệt review đang chờ | Review `isVerified = false` (bị gắn cờ) ẩn khỏi màn phòng và không bao giờ được duyệt lại (chỉ admin `/admin/reviews` có nút duyệt, không có nhắc) | Người viết nhận thông báo "đang chờ kiểm duyệt" và chờ vô thời hạn | Hàng chờ có SLA, hoặc tự duyệt sau X giờ (`FR-REVIEW-002` đợt 1) |

## 2. Bảng lỗi

Chưa ghi nhận lỗi nghiệp vụ nào đã xảy ra thật. Thêm dòng ở đây khi có: tính sai số tiền hiển thị, cho đánh giá khi chưa đủ điều kiện, vượt giới hạn đăng tin, dữ liệu mẫu lẫn vào dữ liệu người dùng thật, mất chứng từ do xóa.

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| — | chưa ghi nhận | — | — | — | — | — |

## 3. Liên quan

- Lỗi kỹ thuật làm sai dữ liệu (migration, kiểu tiền, cascade) ghi ở [database.md](database.md), không chép sang đây.
- Lỗi giao diện tự tính tiền hoặc tự quyết điều kiện đánh giá ghi ở đây (khu vực bị hỏng là nghiệp vụ), kèm nguồn ở `frontend/src/…`.
