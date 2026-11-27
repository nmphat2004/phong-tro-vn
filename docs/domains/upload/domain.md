# Miền: tải ảnh (upload)

> **Tóm tắt:** Nhận ảnh phòng từ trình duyệt, đẩy lên Cloudinary, trả URL và mã băm. Mã băm là đầu vào cho luật phát hiện ảnh trùng của module `fraud` — nên đường này gắn trực tiếp với chống tin giả.
> **Đọc khi:** Sửa `backend/src/upload/`, đổi giới hạn dung lượng/định dạng ảnh, hoặc làm chỗ tải ảnh trong form đăng tin.
> **Không cần đọc nếu:** Chỉ sửa nội dung tin (đọc domain `rooms`).

---

# 0. Thẻ module

```yaml
module: upload
thu_muc: backend/src/upload/
so_huu:
  - (không có bảng CSDL)   # ảnh lưu ở Cloudinary; bản ghi ảnh thuộc RoomImage của rooms
khong_so_huu:
  - RoomImage     # rooms — module chỉ trả URL/hash, rooms mới lưu
api:
  - POST /upload/images
su_kien_ws: không có
man_hinh:
  - SCR-UPLOAD-01: /post        # khối tải ảnh trong form đăng tin
phu_thuoc: []
```

---

# 1. Tổng quan

- **Bài toán:** chủ phòng cần đăng nhiều ảnh thật của phòng; người thuê cần thấy ảnh chất lượng. Đồng thời hệ thống cần mã băm ảnh để phát hiện một chủ đăng cùng bộ ảnh cho nhiều phòng, hoặc chép ảnh của chủ khác.
- **Mục tiêu đo được:** chưa có số. Ứng viên: tỷ lệ tải ảnh thành công, thời gian tải trung bình một ảnh.
- **Phạm vi:** nhận file, kiểm định dạng và dung lượng, nén/cắt, đẩy Cloudinary, trả `url` + `hash`.
- **Ngoài phạm vi:** lưu quan hệ ảnh ↔ phòng (`rooms`), phát hiện ảnh trùng (`fraud`), xóa ảnh khi xóa tin (hiện **chưa có**).

---

# 2. Phân rã tính năng

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-UPLOAD-001` | Tải nhiều ảnh cùng lúc (tối đa 10 file) | hiện có | `upload.controller.ts` `FilesInterceptor('files', 10, …)` |
| `FR-UPLOAD-002` | Giới hạn 5 MB mỗi file | hiện có | `limits: { fileSize: 5 * 1024 * 1024 }` |
| `FR-UPLOAD-003` | Chỉ nhận `jpg`, `jpeg`, `png`, `webp` | hiện có | `fileFilter` |
| `FR-UPLOAD-004` | Chuẩn hóa kích thước 1280×720, nén tự động | hiện có | `upload.service.ts` `transformation` |
| `FR-UPLOAD-005` | Trả `url` và `hash` (ETag Cloudinary) cho từng ảnh | hiện có | `uploadMultipleImages` |
| `FR-UPLOAD-006` | Xóa ảnh theo `publicId` | hiện có (không có route gọi) | `deleteImage` |
| `FR-UPLOAD-007` | Kiểm EXIF để phát hiện ảnh chụp lại màn hình / ảnh tải về | đề xuất | [features-roadmap.md](../../proposals/features-roadmap.md) đợt 1 |

---

# 3. Ngôn ngữ thống nhất

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| Ảnh phòng | `RoomImage` | Bản ghi ảnh gắn phòng, lưu ở module `rooms` | `schema.prisma` |
| URL ảnh | `UploadResult.url` → `RoomImage.url` | Đường dẫn Cloudinary `secure_url` | `upload.service.ts` |
| Mã băm ảnh | `UploadResult.hash` → `RoomImage.hash` | ETag Cloudinary, dùng chống trùng | `upload.service.ts` |
| Thư mục lưu | `folder: 'phong_tro_vn/rooms'` | Tiền tố trên Cloudinary | `upload.service.ts` |

---

# 4. Ranh giới và quyết định

- **Sở hữu (ghi):** không có bảng CSDL. Ảnh nằm ở Cloudinary; module trả về kết quả.
- **Không bao giờ sở hữu:** `RoomImage` (`rooms` lưu khi tạo/sửa tin).
- **Gọi trực tiếp:** không gọi module nào.
- **Đường CSDL:** không chạm CSDL.

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| Không lưu ảnh trên đĩa máy chủ | [ADR-015](../../architecture/decisions.md) | Đĩa pod không bền, cần CDN | ảnh phụ thuộc Cloudinary |
| Chuẩn hóa 1280×720 khi tải | — | Giảm dung lượng, thống nhất khung hình | ảnh bị cắt kiểu `fill` |
| Dùng ETag làm `hash` chống trùng | — | Có sẵn, không phải tự băm | `fraud` so `hash` |
| Không xóa ảnh khi xóa tin (hiện trạng) | — | Chưa nối | rác trên Cloudinary |

---

# 5. Mô hình miền

Module không sở hữu bảng. Ảnh trở thành bản ghi `RoomImage` (module `rooms`) với cột `url`, `hash`, `isPrimary`.

| Thực thể | Bảng | Vai trò với module | Trạng thái | Chi tiết |
|---|---|---|---|---|
| (không có) | — | — | — | — |
| `RoomImage` | `room_images` | module chỉ trả dữ liệu để `rooms` ghi | — | [data-model.md](../../architecture/data-model.md) mục 2 |

---

# 6. Luồng nghiệp vụ

## 6.1 Tải ảnh trong form đăng tin

```mermaid
sequenceDiagram
    autonumber
    actor L as Chủ phòng
    participant W as Next.js /post
    participant C as UploadController
    participant U as UploadService
    participant CL as Cloudinary
    participant R as RoomsService
    L->>W: chọn ảnh
    W->>C: POST /upload/images (multipart, tối đa 10)
    C->>C: FilesInterceptor kiểm 5MB, jpg/png/webp
    C->>U: uploadMultipleImages(files)
    U->>CL: upload_stream (1280x720, quality auto)
    CL-->>U: secure_url + etag
    U-->>C: [{ url, hash }]
    C-->>W: { urls, hashes }
    L->>W: bấm Đăng tin
    W->>R: POST /rooms kèm imageUrls, imageHashes
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| 1 | Controller | Kiểm dung lượng và định dạng | file sai → lỗi | `upload.controller.ts` dòng 34–43 |
| 2 | Service | Đẩy lên Cloudinary, trả `url`, `hash` | lỗi Cloudinary → `reject` | `upload.service.ts` dòng 20–43 |
| 3 | Frontend | Gửi URL + hash kèm tin | — | `frontend/src/lib/api/upload.api.ts` |
| 4 | Rooms | Lưu `RoomImage` | — | domain `rooms` |

---

# 7. Quy tắc nghiệp vụ

`business-rules.md` chưa có nhóm riêng cho upload. Hai ràng buộc đang có là kỹ thuật, không phải nghiệp vụ:

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| chưa có mã | Tối đa 10 ảnh một lần, 5 MB mỗi ảnh, chỉ `jpg/jpeg/png/webp` | `upload.controller.ts` | code |
| `BR-ROOM-001` (liên quan) | Ảnh không phải tiền; nhưng tin phải có ảnh để qua phân tích gian lận | `fraud/fake-listing.service.ts` | code |

Đề xuất cần chốt: có bắt buộc ảnh phải có EXIF gốc (chụp bằng máy ảnh/điện thoại) không. Nếu có thì phải đổi sang lưu ảnh gốc hoặc đọc EXIF trước khi chuẩn hóa — hiện `transformation` có thể làm mất EXIF. Xem mục 13.

---

# 8. Hợp đồng API

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `POST /upload/images` | Tải nhiều ảnh | **không có guard** | multipart `files` | lỗi khi sai định dạng/dung lượng | `lib/api/upload.api.ts` |

Phản hồi: `{ urls: string[], hashes: string[] }`.

Vấn đề: route này **không có `JwtGuard`**, ai cũng gọi được. Xem mục 13.

Sự kiện Socket.io: không có.

---

# 9. Phân quyền

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| khách chưa đăng nhập | **hiện gọi được** (không guard) | không có | đây là lỗ |
| `RENTER` | gọi được (không nên) | không có | — |
| `LANDLORD` | nên là người duy nhất được tải | chưa kiểm | — |
| `ADMIN` | như trên | chưa kiểm | — |

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| ảnh gốc | công khai qua URL Cloudinary | — | `BR-DATA-005` (liên quan bí mật cấu hình) |

---

# 10. AI

Không có. Nhưng `hash` do module này sinh là đầu vào của luật ảnh trùng trong `fraud` (`BR-FRAUD` — luật 6 của tin đăng). Không có hash thì luật đó không chạy.

---

# 11. Màn hình

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-UPLOAD-01` | Khối tải ảnh trong form đăng tin | `/(main)/post` | `LANDLORD` | `upload.api.ts` |
| `SCR-UPLOAD-02` | Khối tải ảnh khi sửa tin | `/(main)/post/[id]` | `LANDLORD` | `upload.api.ts` |

---

# 12. Phi chức năng

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Giới hạn | 10 file/lần, 5 MB/file | interceptor | `upload.controller.ts` |
| Định dạng | `jpg`, `jpeg`, `png`, `webp` | `fileFilter` | `upload.controller.ts` |
| Hiệu năng | đẩy song song bằng `Promise.all` | — | `upload.service.ts` |
| Phụ thuộc ngoài | Cloudinary là điểm chết đơn ([ADR-015](../../architecture/decisions.md)) | — | — |

---

# 13. Nợ kỹ thuật và điểm lệch

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| chưa có mã | `POST /upload/images` **không có `JwtGuard`** | bất kỳ ai cũng đẩy ảnh lên Cloudinary của dự án, tốn tiền, có thể bị lạm dụng lưu trữ | gắn `JwtGuard` + `LandlordGuard`; giới hạn theo người |
| chưa có mã | Không xóa ảnh trên Cloudinary khi xóa tin hoặc bỏ ảnh | rác lưu trữ, tốn phí | xóa theo `publicId`, phải lưu `publicId` |
| chưa có mã | `hash` là ETag Cloudinary — đổi khi ảnh xử lý lại; hai ảnh giống nhau có thể ra ETag khác | chống trùng ảnh không chắc | băm nội dung ảnh trước khi nén |
| chưa có mã | `transformation` có thể bỏ EXIF | không triển khai được luật EXIF | đọc EXIF trước khi đẩy |
| — | `deleteImage` không có route gọi | code chết | nối hoặc bỏ |
| `ENG-003` | Không có test | — | test định dạng, dung lượng, guard |

---

# 14. Kiểm thử

| Mã AC | Kịch bản | Mức | Đã có |
|---|---|---|---|
| `AC-UPLOAD-001` | Gọi không token → 401 (sau khi sửa lỗi mục 13) | đơn vị | chưa |
| `AC-UPLOAD-002` | Tải file `.gif` → từ chối | đơn vị | chưa |
| `AC-UPLOAD-003` | Tải file 6 MB → từ chối | đơn vị | chưa |
| `AC-UPLOAD-004` | Tải 11 file → từ chối | đơn vị | chưa |
| `AC-UPLOAD-005` | Ảnh trả về có `url` và `hash` khác rỗng | tích hợp (cần Cloudinary hoặc giả) | chưa |

---

# 15. Truy vết

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| `FR-UPLOAD-001…005` | chưa có mã | `AC-UPLOAD-002…005` | `ADR-015` | thiếu guard |
| `FR-UPLOAD-006` | — | — | — | `deleteImage` không dùng |
| `FR-UPLOAD-007` | — | — | — | EXIF bị bỏ |
