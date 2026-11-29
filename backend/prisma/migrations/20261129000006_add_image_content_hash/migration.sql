-- FR-UPLOAD-007 / BR-FRAUD-011: băm NỘI DUNG ảnh gốc, không dùng ETag.
--
-- Vấn đề: `room_images.hash` đang lưu ETag của Cloudinary, sinh trên bản ĐÃ
-- QUA transformation (nén, cắt 1280×720). Nên ảnh chụp lại màn hình, ảnh tải
-- từ tin khác rồi cắt lại, hay bộ ảnh dùng cho nhiều phòng đều lọt qua kiểm
-- trùng — vì ETag của chúng khác nhau hoàn toàn.
--
-- `contentHash` băm sha256 trên buffer gốc người dùng tải lên, TRƯỚC khi nén.
ALTER TABLE "room_images" ADD COLUMN "contentHash" TEXT;

-- Truy vấn phát hiện trùng: tìm ảnh có cùng nội dung ở tin khác
CREATE INDEX "room_images_contentHash_idx" ON "room_images"("contentHash")
  WHERE "contentHash" IS NOT NULL;

-- BR-UPLOAD-001: GPS trong EXIF là dữ liệu cá nhân, chỉ dùng nội bộ để đối
-- chiếu vị trí, KHÔNG hiển thị công khai. Lưu toạ độ chụp tách khỏi ảnh CDN.
ALTER TABLE "room_images"
  ADD COLUMN "exifTakenAt" TIMESTAMP(3),
  ADD COLUMN "exifLat" DECIMAL(9,6),
  ADD COLUMN "exifLng" DECIMAL(9,6),
  -- true = ảnh không có EXIF (khả năng cao là ảnh chụp màn hình / tải về)
  ADD COLUMN "exifMissing" BOOLEAN NOT NULL DEFAULT false;
