/** Idempotently upgrades older Neon review tables so moderation accepts every supported state. */
export async function ensureReviewSchema(query) {
  await query(`
    ALTER TABLE reviews ADD COLUMN IF NOT EXISTS admin_note TEXT;
    ALTER TABLE reviews ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE reviews ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
    ALTER TABLE reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  `);

  const { rows } = await query(`
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'reviews'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  `);
  if (rows.some((row) => row.conname === 'reviews_status_allowed')) return;

  for (const { conname } of rows) {
    await query(`ALTER TABLE reviews DROP CONSTRAINT ${quoteIdentifier(conname)}`);
  }
  await query("UPDATE reviews SET status='pending' WHERE status NOT IN ('pending','approved','rejected')");
  await query(`ALTER TABLE reviews ADD CONSTRAINT reviews_status_allowed CHECK (status IN ('pending','approved','rejected'))`);
}

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}
