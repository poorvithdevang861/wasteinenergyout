-- 0010_awareness_leads_referrals.sql
CREATE TABLE IF NOT EXISTS callback_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name VARCHAR(160) NOT NULL,
  contact_person VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  location VARCHAR(160) NOT NULL,
  waste_category_slug VARCHAR(80),
  estimated_daily_kg NUMERIC(12, 2),
  notes TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'NEW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  callback_request_id UUID REFERENCES callback_requests(id) ON DELETE SET NULL,
  lead_source VARCHAR(64) NOT NULL DEFAULT 'CALLBACK_FORM',
  business_name VARCHAR(160) NOT NULL,
  contact_person VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  location VARCHAR(160) NOT NULL,
  waste_category VARCHAR(80),
  estimated_quantity_kg NUMERIC(12, 2),
  status lead_status NOT NULL DEFAULT 'NEW',
  assigned_rep_user_id UUID REFERENCES users(id),
  converted_org_id UUID REFERENCES organizations(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES users(id),
  activity_type VARCHAR(48) NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  referred_org_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  referral_code_used VARCHAR(32) NOT NULL,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  first_completed_contract_id UUID REFERENCES supply_contracts(id),
  first_completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS content_pages (
  slug VARCHAR(80) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  body JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
