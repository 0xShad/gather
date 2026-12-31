-- AlterTable
ALTER TABLE "registrations"
  ALTER COLUMN "attendee_user_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "guest_name" TEXT,
  ADD COLUMN IF NOT EXISTS "guest_email" TEXT,
  ADD COLUMN IF NOT EXISTS "referral_source" TEXT,
  ADD COLUMN IF NOT EXISTS "guest_notes" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "registrations_event_id_guest_email_key" ON "registrations"("event_id", "guest_email");
