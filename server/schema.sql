-- Emitrace database schema. Safe to run more than once.
-- gen_random_uuid() is built into PostgreSQL 13 and later.

CREATE TABLE IF NOT EXISTS organizations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  price_usd    double precision NOT NULL DEFAULT 7.5,
  inr_per_usd  double precision NOT NULL DEFAULT 85,
  factors      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email          text NOT NULL UNIQUE,
  name           text NOT NULL,
  password_hash  text,
  google_sub     text UNIQUE,
  role           text NOT NULL CHECK (role IN ('admin', 'editor', 'verifier')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_login_at  timestamptz
);
CREATE INDEX IF NOT EXISTS users_org_idx ON users(org_id);

CREATE TABLE IF NOT EXISTS plants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code        text NOT NULL,
  name        text NOT NULL,
  state       text NOT NULL DEFAULT '',
  target      double precision NOT NULL CHECK (target > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, code)
);

-- One row per plant per month: the current figures.
CREATE TABLE IF NOT EXISTS entries (
  plant_id    uuid NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  month       text NOT NULL CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),
  cement      double precision NOT NULL CHECK (cement > 0),
  clinker     double precision NOT NULL CHECK (clinker >= 0),
  coal        double precision NOT NULL CHECK (coal >= 0),
  petcoke     double precision NOT NULL CHECK (petcoke >= 0),
  diesel      double precision NOT NULL CHECK (diesel >= 0),
  grid        double precision NOT NULL CHECK (grid >= 0),
  updated_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plant_id, month)
);

-- Append-only, hash-linked audit ledger. One chain per organization.
CREATE TABLE IF NOT EXISTS ledger_records (
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  idx         integer NOT NULL,
  time        text NOT NULL,
  plant_code  text NOT NULL,
  month       text NOT NULL,
  action      text NOT NULL,
  data_hash   text NOT NULL,
  prev_hash   text NOT NULL,
  hash        text NOT NULL,
  snapshot    jsonb,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (org_id, idx)
);

-- Sign-offs by verifiers or admins after checking the chain.
CREATE TABLE IF NOT EXISTS verifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  ok          boolean NOT NULL,
  head_hash   text NOT NULL,
  records     integer NOT NULL,
  note        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verifications_org_idx ON verifications(org_id, created_at DESC);

-- The app connects directly as the database owner, which bypasses row-level security.
-- Turning RLS on with no policies blocks access through Supabase's public REST API (anon key).
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE plants ENABLE ROW LEVEL SECURITY;
ALTER TABLE entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
