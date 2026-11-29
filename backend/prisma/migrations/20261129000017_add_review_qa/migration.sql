-- FR-REVIEW-011: hỏi đáp dưới đánh giá.
--
-- Vì sao: người đọc đánh giá còn thắc mắc ("cách âm thế nào?") nhưng không có
-- chỗ hỏi; hỏi trong chat thì chỉ một người biết, người sau phải hỏi lại.
--
-- BR-REVIEW-013: câu hỏi/đáp cũng phải QUA KIỂM DUYỆT như đánh giá — nên có
-- cột status riêng, mặc định PENDING, không hiện công khai.
CREATE TYPE "QaStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "review_questions" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "QaStatus" NOT NULL DEFAULT 'PENDING',
    -- BR-REVIEW-013: ai duyệt, khi nào
    "moderatedAt" TIMESTAMP(3),
    "moderatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "review_answers" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "QaStatus" NOT NULL DEFAULT 'PENDING',
    "moderatedAt" TIMESTAMP(3),
    "moderatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_answers_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "review_questions_reviewId_status_idx"
  ON "review_questions"("reviewId", "status");
CREATE INDEX "review_answers_questionId_status_idx"
  ON "review_answers"("questionId", "status");

-- Nội dung rỗng thì không có gì để duyệt
ALTER TABLE "review_questions"
  ADD CONSTRAINT "review_questions_content_not_empty"
  CHECK (length(trim("content")) >= 5);
ALTER TABLE "review_answers"
  ADD CONSTRAINT "review_answers_content_not_empty"
  CHECK (length(trim("content")) >= 5);

ALTER TABLE "review_questions"
  ADD CONSTRAINT "review_questions_reviewId_fkey"
  FOREIGN KEY ("reviewId") REFERENCES "reviews"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review_questions"
  ADD CONSTRAINT "review_questions_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "review_answers"
  ADD CONSTRAINT "review_answers_questionId_fkey"
  FOREIGN KEY ("questionId") REFERENCES "review_questions"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review_answers"
  ADD CONSTRAINT "review_answers_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
