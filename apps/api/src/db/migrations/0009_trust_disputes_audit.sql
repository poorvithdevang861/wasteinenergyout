-- 0009_trust_disputes_audit.sql
CREATE TABLE IF NOT EXISTS verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  document_type VARCHAR(64) NOT NULL,
  document_number_masked VARCHAR(64),
  storage_key TEXT NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  uploaded_by_user_id UUID NOT NULL REFERENCES users(id),
  review_status verification_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  reviewer_user_id UUID NOT NULL REFERENCES users(id),
  previous_status verification_status NOT NULL,
  new_status verification_status NOT NULL,
  review_notes TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS organization_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  badge badge_type NOT NULL,
  explanation TEXT NOT NULL,
  verified_by_user_id UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (organization_id, badge)
);

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES supply_contracts(id),
  reviewer_org_id UUID NOT NULL REFERENCES organizations(id),
  target_org_id UUID NOT NULL REFERENCES organizations(id),
  communication_score INTEGER NOT NULL CHECK (communication_score BETWEEN 1 AND 5),
  reliability_score INTEGER NOT NULL CHECK (reliability_score BETWEEN 1 AND 5),
  timeliness_score INTEGER NOT NULL CHECK (timeliness_score BETWEEN 1 AND 5),
  collection_score INTEGER NOT NULL CHECK (collection_score BETWEEN 1 AND 5),
  quality_score INTEGER NOT NULL CHECK (quality_score BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contract_id, reviewer_org_id)
);

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispute_number VARCHAR(32) NOT NULL UNIQUE,
  collection_order_id UUID NOT NULL REFERENCES collection_orders(id),
  contract_id UUID NOT NULL REFERENCES supply_contracts(id),
  raised_by_org_id UUID NOT NULL REFERENCES organizations(id),
  raised_by_user_id UUID NOT NULL REFERENCES users(id),
  against_org_id UUID NOT NULL REFERENCES organizations(id),
  category dispute_category NOT NULL,
  description TEXT NOT NULL,
  evidence_notes TEXT,
  status dispute_status NOT NULL DEFAULT 'OPEN',
  resolution_notes TEXT,
  resolved_by_user_id UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_org_id UUID NOT NULL REFERENCES organizations(id),
  reporter_user_id UUID NOT NULL REFERENCES users(id),
  reported_org_id UUID NOT NULL REFERENCES organizations(id),
  reason TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id),
  actor_org_id UUID REFERENCES organizations(id),
  action VARCHAR(96) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_row_mutation();
