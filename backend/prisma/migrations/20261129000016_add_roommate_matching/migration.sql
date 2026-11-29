-- FR-REC-007: ghép người ở ghép.
--
-- Vì sao: sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là nguồn
-- gian lận và tranh chấp lớn.
--
-- BR-DATA-010: giới tính, giờ giấc, thú nuôi, hút thuốc là DỮ LIỆU NHẠY CẢM —
-- chỉ dùng để ghép, KHÔNG trả ra API công khai. Vì vậy bảng này tách khỏi
-- `users`: đọc `users` không kéo theo dữ liệu nhạy cảm.
CREATE TYPE "RoommateGender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- Giờ giấc sinh hoạt: dùng để ghép người cùng nhịp, không phải để đánh giá
CREATE TYPE "RoommateSchedule" AS ENUM ('EARLY_BIRD', 'NIGHT_OWL', 'FLEXIBLE');

CREATE TABLE "roommate_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gender" "RoommateGender" NOT NULL,
    "schedule" "RoommateSchedule" NOT NULL DEFAULT 'FLEXIBLE',
    -- Thú nuôi và hút thuốc là câu hỏi CÓ/KHÔNG, không phải mô tả tự do
    "hasPets" BOOLEAN NOT NULL DEFAULT false,
    "smokes" BOOLEAN NOT NULL DEFAULT false,
    "budgetMin" DECIMAL(18,2) NOT NULL,
    "budgetMax" DECIMAL(18,2) NOT NULL,
    -- Quận muốn ở, dạng khoá đã chuẩn hoá ('quan-1')
    "districts" TEXT[],
    -- BR-REC-001: tắt thì không xuất hiện trong gợi ý của ai
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roommate_profiles_pkey" PRIMARY KEY ("id")
);

-- Mỗi người một hồ sơ
CREATE UNIQUE INDEX "roommate_profiles_userId_key" ON "roommate_profiles"("userId");

-- Bày tỏ quan tâm: CHỈ khi CẢ HAI có bản ghi mới mở chat (BR-REC-001)
CREATE TABLE "roommate_interests" (
    "id" TEXT NOT NULL,
    -- Người bày tỏ
    "fromUserId" TEXT NOT NULL,
    -- Người được bày tỏ
    "toUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roommate_interests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roommate_interests_from_to_key"
  ON "roommate_interests"("fromUserId", "toUserId");

ALTER TABLE "roommate_profiles"
  ADD CONSTRAINT "roommate_profiles_budget_valid"
  CHECK ("budgetMin" >= 0 AND "budgetMax" >= "budgetMin");

-- Không tự quan tâm chính mình
ALTER TABLE "roommate_interests"
  ADD CONSTRAINT "roommate_interests_not_self"
  CHECK ("fromUserId" <> "toUserId");

ALTER TABLE "roommate_profiles"
  ADD CONSTRAINT "roommate_profiles_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "roommate_interests"
  ADD CONSTRAINT "roommate_interests_fromUserId_fkey"
  FOREIGN KEY ("fromUserId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "roommate_interests"
  ADD CONSTRAINT "roommate_interests_toUserId_fkey"
  FOREIGN KEY ("toUserId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
