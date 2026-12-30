-- AlterTable
ALTER TABLE "registrations"
  ALTER COLUMN "attendee_user_id" DROP NOT NULL,
  ADD COLUMN "guest_name" TEXT,
  ADD COLUMN "guest_email" TEXT,
  ADD COLUMN "referral_source" TEXT,
  ADD COLUMN "guest_notes" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "registrations_event_id_guest_email_key" ON "registrations"("event_id", "guest_email");
