# Cần làm — cảnh báo giảm giá (`ENG-027`)

> **Tóm tắt:** `FR-MONEY-002` — khi chủ phòng hạ giá tin, người đã lưu tin phải được báo. Hiện `SavedRoom` có dữ liệu nhưng không ai dùng để báo.
> **Đọc khi:** Làm `FR-MONEY-002`.

## Điều kiện chặn (đã kiểm)

`ENG-027` cần lỗi "bật/tắt thông báo theo loại" chạy đúng trước. Kiểm ngày 2026-11-29:
`notifications/notifications.service.ts` có `NotificationPreference` nhưng **chưa kiểm chặn khi tạo thông báo** — người tắt thông báo vẫn nhận. Phải sửa trước, nếu không thì cảnh báo giảm giá sẽ spam đúng những người đã tắt.

## Việc

1. `rooms.write.ts` `updateRoom`: so `price` cũ với mới; giảm thì tạo thông báo loại mới `ROOM_PRICE_DROPPED` cho mọi `SavedRoom` của tin đó.
2. Phải kiểm `NotificationPreference` trước khi tạo (việc chặn ở trên).
3. Không báo nếu giảm dưới 1% (nhiễu).
