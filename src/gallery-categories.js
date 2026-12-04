const defaultCategories = ['Weddings', 'Portraits', 'Outdoor', 'Events', 'Commercial', 'Sports'];

export async function ensureGalleryCategories(query) {
  await query(`CREATE TABLE IF NOT EXISTS gallery_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await query('CREATE UNIQUE INDEX IF NOT EXISTS gallery_categories_name_unique ON gallery_categories(LOWER(name))');
  await query(`INSERT INTO gallery_categories(name)
    SELECT DISTINCT BTRIM(category) FROM gallery_items
    WHERE category IS NOT NULL AND BTRIM(category) <> ''
    ON CONFLICT DO NOTHING`);
  await query('INSERT INTO gallery_categories(name) SELECT UNNEST($1::text[]) ON CONFLICT DO NOTHING', [defaultCategories]);
}

export { defaultCategories };
