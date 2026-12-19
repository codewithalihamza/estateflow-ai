-- Enforce consistent approval/rejection metadata (prevents ambiguous terminal states).
ALTER TABLE "draft_records" ADD CONSTRAINT "draft_records_terminal_state_check" CHECK (
  (
    "status" = 'pending_approval'
    AND "approved_by_id" IS NULL
    AND "rejected_by_id" IS NULL
    AND "approved_at" IS NULL
    AND "rejected_at" IS NULL
  )
  OR (
    "status" = 'approved'
    AND "approved_by_id" IS NOT NULL
    AND "approved_at" IS NOT NULL
    AND "rejected_by_id" IS NULL
    AND "rejected_at" IS NULL
  )
  OR (
    "status" = 'rejected'
    AND "rejected_by_id" IS NOT NULL
    AND "rejected_at" IS NOT NULL
    AND "approved_by_id" IS NULL
    AND "approved_at" IS NULL
  )
);