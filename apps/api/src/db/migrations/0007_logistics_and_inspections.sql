-- 0007_logistics_and_inspections.sql
CREATE TABLE IF NOT EXISTS logistics_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  service_areas TEXT NOT NULL,
  contact_phone VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  logistics_profile_id UUID NOT NULL REFERENCES logistics_profiles(id) ON DELETE CASCADE,
  registration_number VARCHAR(32) NOT NULL,
  vehicle_type VARCHAR(64) NOT NULL,
  capacity_kg NUMERIC(12, 2) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS collection_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(32) NOT NULL UNIQUE,
  contract_id UUID NOT NULL REFERENCES supply_contracts(id),
  scheduled_date TIMESTAMPTZ NOT NULL,
  collection_method collection_method NOT NULL,
  assigned_logistics_org_id UUID REFERENCES organizations(id),
  assigned_party_name VARCHAR(160) NOT NULL,
  vehicle_number VARCHAR(40),
  driver_phone VARCHAR(30),
  declared_kg NUMERIC(12, 2) NOT NULL,
  pickup_kg NUMERIC(12, 2),
  pickup_confirmed_at TIMESTAMPTZ,
  pickup_confirmed_by_user_id UUID REFERENCES users(id),
  status collection_status NOT NULL DEFAULT 'SCHEDULED',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS delivery_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_order_id UUID NOT NULL UNIQUE REFERENCES collection_orders(id),
  declared_kg NUMERIC(12, 2) NOT NULL,
  pickup_kg NUMERIC(12, 2),
  receiving_kg NUMERIC(12, 2) NOT NULL,
  delivered_at TIMESTAMPTZ NOT NULL,
  received_by_user_id UUID NOT NULL REFERENCES users(id),
  weighbridge_slip_ref VARCHAR(80),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quality_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_record_id UUID NOT NULL UNIQUE REFERENCES delivery_records(id),
  inspector_user_id UUID NOT NULL REFERENCES users(id),
  accepted_kg NUMERIC(12, 2) NOT NULL,
  rejected_kg NUMERIC(12, 2) NOT NULL,
  physical_discrepancy_kg NUMERIC(12, 2) NOT NULL,
  outcome inspection_outcome NOT NULL,
  rejection_reason TEXT,
  moisture_notes TEXT,
  contamination_notes TEXT,
  inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_final BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS delivery_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_order_id UUID NOT NULL REFERENCES collection_orders(id) ON DELETE CASCADE,
  attachment_type VARCHAR(48) NOT NULL,
  storage_key TEXT NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  uploaded_by_user_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
