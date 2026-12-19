-- Attachment ingestion metadata (voice STT / receipt OCR evidence)
ALTER TABLE "attachments"
  ADD COLUMN IF NOT EXISTS "storage_bucket" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "derived_text" TEXT,
  ADD COLUMN IF NOT EXISTS "ingestion_meta" JSONB;