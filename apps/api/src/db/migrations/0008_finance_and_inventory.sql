-- 0008_finance_and_inventory.sql
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plant_profile_id UUID NOT NULL REFERENCES plant_profiles(id),
  category_id UUID NOT NULL REFERENCES feedstock_categories(id),
  delivery_record_id UUID NOT NULL UNIQUE REFERENCES delivery_records(id),
  quantity_delta_kg NUMERIC(12, 2) NOT NULL,
  entry_type VARCHAR(32) NOT NULL DEFAULT 'DELIVERY_ACCEPTED',
  recorded_by_user_id UUID NOT NULL REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION prevent_row_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only and cannot be modified or deleted', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inventory_immutable ON inventory_transactions;
CREATE TRIGGER trg_inventory_immutable
  BEFORE UPDATE OR DELETE ON inventory_transactions
  FOR EACH ROW EXECUTE FUNCTION prevent_row_mutation();

CREATE TABLE IF NOT EXISTS financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_number VARCHAR(32) NOT NULL UNIQUE,
  contract_id UUID NOT NULL REFERENCES supply_contracts(id),
  collection_order_id UUID NOT NULL UNIQUE REFERENCES collection_orders(id),
  supplier_org_id UUID NOT NULL REFERENCES organizations(id),
  plant_org_id UUID NOT NULL REFERENCES organizations(id),
  commercial_model commercial_model NOT NULL,
  accepted_kg NUMERIC(12, 2) NOT NULL,
  rate_per_kg_inr NUMERIC(10, 2) NOT NULL,
  material_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  disposal_fee_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transport_supplier_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  transport_plant_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  platform_fee_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  other_charges_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_supplier_amount_inr NUMERIC(12, 2) NOT NULL,
  payment_status payment_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  financial_transaction_id UUID NOT NULL UNIQUE REFERENCES financial_transactions(id),
  fee_bps INTEGER NOT NULL DEFAULT 0,
  amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  financial_transaction_id UUID NOT NULL REFERENCES financial_transactions(id),
  paid_amount_inr NUMERIC(12, 2) NOT NULL,
  payment_reference VARCHAR(120) NOT NULL,
  payment_method VARCHAR(48) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by_user_id UUID NOT NULL REFERENCES users(id),
  notes TEXT
);
