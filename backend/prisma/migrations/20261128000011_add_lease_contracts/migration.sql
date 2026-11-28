-- FR-LEASE-001: hợp đồng thuê và phụ lục.
--
-- ADR-019: nền tảng không giữ tiền cọc, không chuyển tiền — hợp đồng chỉ ghi
-- nhận thoả thuận; `signedBy*At` là hai bên tự bấm xác nhận, không phải bằng
-- chứng thanh toán.
--
-- BR-LEASE-004: hợp đồng đã ký không sửa; thay đổi đi qua `lease_amendments`.
-- BR-LEASE-008: `monthlyRent`, `deposit`, `electricityCost`, `waterCost` chép
-- từ `rooms` lúc tạo, nên đổi giá tin sau này không làm sai hợp đồng cũ.
CREATE TYPE "LeaseStatus" AS ENUM ('DRAFT', 'SIGNED', 'ENDED');

CREATE TABLE "lease_contracts" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "landlordId" TEXT NOT NULL,
    "renterId" TEXT NOT NULL,
    "status" "LeaseStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "months" INTEGER NOT NULL,
    "monthlyRent" DECIMAL(18,2) NOT NULL,
    "deposit" DECIMAL(18,2) NOT NULL,
    "terms" JSONB,
    "electricityCost" DECIMAL(18,2) NOT NULL,
    "waterCost" DECIMAL(18,2) NOT NULL,
    "waterChargeType" "WaterChargeType" NOT NULL DEFAULT 'PER_M3',
    "occupants" INTEGER NOT NULL DEFAULT 1,
    "signedAt" TIMESTAMP(3),
    "signedByLandlordAt" TIMESTAMP(3),
    "signedByRenterAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lease_contracts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "lease_amendments" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lease_amendments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lease_contracts_roomId_renterId_startDate_key"
  ON "lease_contracts"("roomId", "renterId", "startDate");
CREATE INDEX "lease_contracts_roomId_status_idx" ON "lease_contracts"("roomId", "status");
CREATE INDEX "lease_contracts_renterId_idx" ON "lease_contracts"("renterId");
CREATE INDEX "lease_amendments_contractId_createdAt_idx"
  ON "lease_amendments"("contractId", "createdAt");

-- BR-LEASE-001: cọc ≥ 0, tiền thuê > 0, kỳ hạn ≥ 1 tháng, ngày kết thúc sau ngày bắt đầu
ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_money_non_negative"
  CHECK ("monthlyRent" >= 0 AND "deposit" >= 0
         AND "electricityCost" >= 0 AND "waterCost" >= 0);

ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_months_positive" CHECK ("months" >= 1);

ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_occupants_positive" CHECK ("occupants" >= 1);

ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_date_order" CHECK ("endDate" > "startDate");

-- BR-LEASE-001: cọc không lớn hơn tiền thuê các tháng cọc (tối đa bằng
-- `months × monthlyRent`); BR-LEASE-002 nói trên 2 tháng phải có ghi chú, luật
-- đó không chặn được ở CSDL vì "2 tháng" là `deposit / monthlyRent`, nên chỉ
-- chặn trần tuyệt đối ở đây.
ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_deposit_within_rent"
  CHECK ("monthlyRent" = 0 OR "deposit" <= "monthlyRent" * "months");

-- Không cho người thuê trùng chủ phòng
ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_two_parties"
  CHECK ("landlordId" <> "renterId");

ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_landlordId_fkey"
  FOREIGN KEY ("landlordId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lease_contracts"
  ADD CONSTRAINT "lease_contracts_renterId_fkey"
  FOREIGN KEY ("renterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "lease_amendments"
  ADD CONSTRAINT "lease_amendments_contractId_fkey"
  FOREIGN KEY ("contractId") REFERENCES "lease_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
