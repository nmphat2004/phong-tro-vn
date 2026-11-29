import { Prisma } from '@prisma/client';

/**
 * `select` cho `RoomImage` khi trả ra API (`BR-UPLOAD-001`, `BR-DATA-001`).
 *
 * **Vì sao phải có:** `include: { images: true }` trả **mọi** cột, kể cả
 * `exifLat`/`exifLng` — toạ độ GPS nhà người dùng, thứ mà `BR-UPLOAD-001` cấm
 * lộ ra ngoài. Nó cũng lộ `contentHash` để người ta dò xem ảnh nào trùng với
 * ảnh nào. Không ai thấy lỗi vì dữ liệu vẫn "chạy đúng" — chỉ là dữ liệu cá
 * nhân đi ra ngoài âm thầm.
 *
 * Cột nội bộ (`contentHash`, `exif*`) chỉ đọc được ở backend qua truy vấn riêng
 * của module `fraud`/`upload`, không đi qua `select` này.
 */
export const PUBLIC_ROOM_IMAGE_SELECT = {
  id: true,
  url: true,
  isPrimary: true,
  // `hash` là ETag Cloudinary — vô hại và web đang dùng khi gửi lại ảnh cũ
  hash: true,
} satisfies Prisma.RoomImageSelect;

/** `select` công khai của ảnh, dùng khi cần kèm điều kiện sắp xếp. */
export const PUBLIC_ROOM_IMAGES = {
  select: PUBLIC_ROOM_IMAGE_SELECT,
} satisfies Prisma.Room$imagesArgs;
