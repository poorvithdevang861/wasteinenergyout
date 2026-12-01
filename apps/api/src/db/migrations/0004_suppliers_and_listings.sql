-- 0004_suppliers_and_listings.sql
CREATE TABLE IF NOT EXISTS supplier_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  business_type VARCHAR(64) NOT NULL,
  primary_motivation VARCHAR(64) NOT NULL DEFAULT 'RELIABLE_COLLECTION',
  locality VARCHAR(120) NOT NULL DEFAULT 'Pune',
  city VARCHAR(80) NOT NULL DEFAULT 'Pune',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 18.5204,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 73.8567,
  contact_person VARCHAR(120),
  assisted_by_ops BOOLEAN NOT NULL DEFAULT FALSE,
  consent_recorded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS waste_generation_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_profile_id UUID NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES feedstock_categories(id),
  subcategory VARCHAR(120),
  typical_quantity_kg NUMERIC(12, 2) NOT NULL,
  quantity_unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  frequency frequency_type NOT NULL,
  city VARCHAR(80) NOT NULL,
  locality VARCHAR(120) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  storage_conditions TEXT NOT NULL,
  segregation_practices TEXT NOT NULL,
  known_contamination TEXT NOT NULL DEFAULT 'None declared',
  collection_availability TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS waste_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_profile_id UUID NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES feedstock_categories(id),
  title VARCHAR(160) NOT NULL,
  quantity_kg NUMERIC(12, 2) NOT NULL,
  remaining_quantity_kg NUMERIC(12, 2) NOT NULL,
  frequency frequency_type NOT NULL,
  available_from DATE NOT NULL,
  available_until DATE NOT NULL,
  source_description TEXT NOT NULL,
  storage_conditions TEXT NOT NULL,
  known_contamination TEXT NOT NULL DEFAULT 'None declared',
  commercial_preference listing_commercial_pref NOT NULL,
  expected_price_per_kg_inr NUMERIC(10, 2),
  collection_preference collection_method NOT NULL,
  motivation VARCHAR(64) NOT NULL DEFAULT 'RELIABLE_COLLECTION',
  locality VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL DEFAULT 'Pune',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  moderation_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listing_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES waste_listings(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Conditionally attach PostGIS geography columns & GIST indexes when PostGIS is installed
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    ALTER TABLE supplier_profiles ADD COLUMN IF NOT EXISTS location GEOGRAPHY(Point, 4326);
    ALTER TABLE waste_listings ADD COLUMN IF NOT EXISTS location GEOGRAPHY(Point, 4326);
    CREATE INDEX IF NOT EXISTS idx_supplier_profiles_location ON supplier_profiles USING GIST(location);
    CREATE INDEX IF NOT EXISTS idx_waste_listings_location ON waste_listings USING GIST(location);
  END IF;
END $$;
