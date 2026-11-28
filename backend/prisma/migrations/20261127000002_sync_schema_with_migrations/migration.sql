-- AlterTable: users (nullable passwordHash for Google OAuth + googleId)
ALTER TABLE "users" ALTER COLUMN "passwordHash" DROP NOT NULL,
ADD COLUMN "googleId" TEXT;

CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");

-- CreateTable: password_reset_codes
CREATE TABLE "password_reset_codes" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "password_reset_codes_email_code_idx" ON "password_reset_codes"("email", "code");

-- AlterTable: reviews
ALTER TABLE "reviews" ADD COLUMN "ipAddress" TEXT,
ADD COLUMN "rentalVerified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: room_images
ALTER TABLE "room_images" ADD COLUMN "hash" TEXT;
