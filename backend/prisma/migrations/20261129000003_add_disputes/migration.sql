-- FR-TRUST-001: khiếu nại có bằng chứng, hạn xử lý 48 giờ, kết luận có lý do.
--
-- Khác `reports` (báo cáo tin, ai cũng báo được, không có hạn): khiếu nại là
-- việc nghiêm trọng hơn — có bằng chứng, có bên bị khiếu nại, có yêu cầu bồi
-- thường/hoàn cọc, và có cam kết thời gian xử lý với người dùng.
--
-- BR-TRUST-007: `dueAt` = lúc mở + 48 giờ. Quá hạn thì báo động nội bộ, KHÔNG
-- tự đóng — máy không được quyết việc kiện tụng (ADR-012).
-- BR-TRUST-008: kết luận bắt buộc có lý do + căn cứ.
-- BR-TRUST-009: KHÔNG xoá khiếu nại, chỉ đóng; mọi chuyển trạng thái ghi vào
-- `dispute_events` (khớp BR-ADMIN-005).
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

CREATE TYPE "DisputeCategory" AS ENUM (
  'DEPOSIT_NOT_RETURNED',
  'ROOM_NOT_AS_DESCRIBED',
  'LANDLORD_UNREACHABLE',
  'UNFAIR_DEDUCTION',
  'SAFETY_OR_SECURITY',
  'OTHER'
);

CREATE TABLE "disputes" (
    "id" TEXT NOT NULL,
    "roomId" TEXT,
    "openedById" TEXT NOT NULL,
    "againstUserId" TEXT,
    "category" "DisputeCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "evidenceUrls" TEXT[],
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "dueAt" TIMESTAMP(3) NOT NULL,
    "resolvedById" TEXT,
    "resolution" TEXT,
    "resolutionBasis" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disputes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dispute_events" (
    "id" TEXT NOT NULL,
    "disputeId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "fromStatus" "DisputeStatus",
    "toStatus" "DisputeStatus" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispute_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "disputes_status_dueAt_idx" ON "disputes"("status", "dueAt");
CREATE INDEX "disputes_openedById_idx" ON "disputes"("openedById");
CREATE INDEX "dispute_events_disputeId_createdAt_idx"
  ON "dispute_events"("disputeId", "createdAt");

-- Không tự khiếu nại chính mình
ALTER TABLE "disputes"
  ADD CONSTRAINT "disputes_not_against_self"
  CHECK ("againstUserId" IS NULL OR "againstUserId" <> "openedById");

ALTER TABLE "disputes"
  ADD CONSTRAINT "disputes_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "disputes"
  ADD CONSTRAINT "disputes_openedById_fkey"
  FOREIGN KEY ("openedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "disputes"
  ADD CONSTRAINT "disputes_againstUserId_fkey"
  FOREIGN KEY ("againstUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "disputes"
  ADD CONSTRAINT "disputes_resolvedById_fkey"
  FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "dispute_events"
  ADD CONSTRAINT "dispute_events_disputeId_fkey"
  FOREIGN KEY ("disputeId") REFERENCES "disputes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
