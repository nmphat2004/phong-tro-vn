-- FR-LEASE-004: phiếu sửa chữa.
--
-- Vì sao: người thuê nhắn chat "hỏng máy lạnh", chủ trả lời qua loa, không ai
-- nhớ. Không có hạn, không có lịch sử — nên không ai chịu trách nhiệm.
--
-- BR-LEASE-011: mỗi lần đổi trạng thái ghi ai/khi nào/từ đâu sang đâu; không
-- xoá phiếu, không xoá lịch sử.
-- BR-LEASE-012: sự cố khẩn (điện, nước, khoá) chủ phải phản hồi trong 24 giờ.
CREATE TYPE "TicketSeverity" AS ENUM ('LOW', 'NORMAL', 'URGENT');

CREATE TYPE "TicketStatus" AS ENUM (
  'OPEN',
  'ACKED',
  'IN_PROGRESS',
  'DONE',
  'DISPUTED'
);

CREATE TABLE "maintenance_tickets" (
    "id" TEXT NOT NULL,
    "leaseId" TEXT NOT NULL,
    -- Người mở (thường là người thuê). Giữ lại vì phiếu là chứng từ.
    "openedById" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrls" TEXT[],
    "severity" "TicketSeverity" NOT NULL DEFAULT 'NORMAL',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    -- BR-LEASE-012: chỉ sự cố khẩn mới có hạn 24 giờ
    "dueAt" TIMESTAMP(3),
    -- Chủ hẹn ngày sửa khi nhận phiếu
    "scheduledFor" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "maintenance_tickets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ticket_events" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "fromStatus" "TicketStatus",
    "toStatus" "TicketStatus" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "maintenance_tickets_leaseId_createdAt_idx"
  ON "maintenance_tickets"("leaseId", "createdAt");
-- Hàng chờ của chủ: phiếu còn mở, sắp tới hạn trước
CREATE INDEX "maintenance_tickets_status_dueAt_idx"
  ON "maintenance_tickets"("status", "dueAt");
CREATE INDEX "ticket_events_ticketId_createdAt_idx"
  ON "ticket_events"("ticketId", "createdAt");

ALTER TABLE "maintenance_tickets"
  ADD CONSTRAINT "maintenance_tickets_leaseId_fkey"
  FOREIGN KEY ("leaseId") REFERENCES "lease_contracts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maintenance_tickets"
  ADD CONSTRAINT "maintenance_tickets_openedById_fkey"
  FOREIGN KEY ("openedById") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ticket_events"
  ADD CONSTRAINT "ticket_events_ticketId_fkey"
  FOREIGN KEY ("ticketId") REFERENCES "maintenance_tickets"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
