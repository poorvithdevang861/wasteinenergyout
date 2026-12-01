-- 0005_plants_and_procurement.sql
CREATE TABLE IF NOT EXISTS plant_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  plant_name VARCHAR(160) NOT NULL,
  plant_type VARCHAR(48) NOT NULL DEFAULT 'CBG',
  daily_capacity_kg NUMERIC(14, 2) NOT NULL,
  service_radius_km NUMERIC(8, 2) NOT NULL DEFAULT 40,
  address_line TEXT NOT NULL,
  locality VARCHAR(120) NOT NULL,
  city VARCHAR(80) NOT NULL DEFAULT 'Pune',
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  operational_hours VARCHAR(120) NOT NULL,
  weighbridge_available BOOLEAN NOT NULL DEFAULT TRUE,
  supported_collection_methods JSONB NOT NULL DEFAULT '["PLANT_PICKUP"]',
  commercial_models_supported JSONB NOT NULL DEFAULT '["PAID_SUPPLY","FREE_SUPPLY"]',
  description TEXT,
  is_accepting BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS plant_feedstock_acceptance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_profile_id UUID NOT NULL REFERENCES plant_profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES feedstock_categories(id),
  min_batch_kg NUMERIC(12, 2) NOT NULL DEFAULT 50,
  max_contamination_pct NUMERIC(5, 2) NOT NULL DEFAULT 5,
  segregation_required TEXT NOT NULL,
  notes TEXT,
  UNIQUE (plant_profile_id, category_id)
);

CREATE TABLE IF NOT EXISTS procurement_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_profile_id UUID NOT NULL REFERENCES plant_profiles(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  min_quantity_kg NUMERIC(12, 2) NOT NULL,
  max_quantity_kg NUMERIC(12, 2) NOT NULL,
  frequency frequency_type NOT NULL,
  commercial_model commercial_model NOT NULL,
  rate_per_kg_inr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  collection_method collection_method NOT NULL,
  valid_from DATE NOT NULL,
  valid_until DATE NOT NULL,
  quality_specs TEXT NOT NULL,
  max_contamination_pct NUMERIC(5, 2) NOT NULL DEFAULT 5,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS procurement_feedstocks (
  procurement_requirement_id UUID NOT NULL REFERENCES procurement_requirements(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES feedstock_categories(id),
  PRIMARY KEY (procurement_requirement_id, category_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    ALTER TABLE plant_profiles ADD COLUMN IF NOT EXISTS location GEOGRAPHY(Point, 4326);
    CREATE INDEX IF NOT EXISTS idx_plant_profiles_location ON plant_profiles USING GIST(location);
  END IF;
END $$;
