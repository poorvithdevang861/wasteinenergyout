-- 0003_feedstock_taxonomy.sql
CREATE TABLE IF NOT EXISTS feedstock_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES feedstock_categories(id) ON DELETE SET NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  examples TEXT NOT NULL,
  segregation_guidance TEXT NOT NULL,
  contamination_risks TEXT NOT NULL,
  default_unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
