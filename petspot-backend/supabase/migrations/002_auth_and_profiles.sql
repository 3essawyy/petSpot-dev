-- ==========================================
-- Migration 002: Auth & User Management (Module 9)
-- ==========================================
-- Depends on: 001 (user_role, account_type, auth_provider, verification_type, verification_status enums)
-- NOTE: Supabase Auth handles the core auth flow (sign-up, JWT, OAuth).
-- The "profiles" table extends auth.users with app-specific fields.
-- It is linked 1:1 to auth.users via id = auth.uid().
-- ==========================================

-- ── Helper function (used by all updated_at triggers) ──────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ── profiles ───────────────────────────────────────────────────────────────
CREATE TABLE profiles (
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         text UNIQUE,
  phone         text UNIQUE,
  display_name  text,
  avatar_url    text,       -- S3/CloudFront URL
  cover_url     text,       -- S3/CloudFront URL
  bio           text,
  location_city text,

  account_type  account_type NOT NULL DEFAULT 'pet_owner',
  roles         user_role[]  NOT NULL DEFAULT '{owner}',
  auth_provider auth_provider NOT NULL DEFAULT 'email',

  is_verified   boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,
  is_suspended  boolean NOT NULL DEFAULT false,
  is_private    boolean NOT NULL DEFAULT false,

  notification_preferences jsonb DEFAULT '{"social": true, "bookings": true, "marketplace": true, "health_reminders": true, "missing_alerts": true}'::jsonb,
  location_sharing_enabled boolean NOT NULL DEFAULT true,

  two_factor_enabled boolean NOT NULL DEFAULT false,
  two_factor_secret  text,   -- TOTP secret, encrypted at rest by Supabase vault

  device_tokens jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "token": "...", "platform": "ios"|"android", "updated_at": "..." }]

  followers_count  integer NOT NULL DEFAULT 0,
  following_count  integer NOT NULL DEFAULT 0,
  pet_count        integer NOT NULL DEFAULT 0,

  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE  profiles IS 'App-layer user profile. Extends Supabase auth.users 1:1.';
COMMENT ON COLUMN profiles.roles IS 'PostgreSQL native array. A user can hold multiple roles (e.g., owner + vendor). Checked at app layer for permission gates.';
COMMENT ON COLUMN profiles.device_tokens IS 'FCM push tokens. jsonb array because each entry is a complex object with platform metadata.';
COMMENT ON COLUMN profiles.is_active IS 'False = soft-deleted. 30-day recovery window before hard purge (GDPR/PDPL compliance).';

CREATE INDEX idx_profiles_location_city ON profiles (location_city);
CREATE INDEX idx_profiles_account_type  ON profiles (account_type);

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (NOT is_private OR id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());


-- ── refresh_tokens ─────────────────────────────────────────────────────────
-- NOTE: Supabase Auth manages its own refresh tokens internally.
-- This table is only needed if you implement a CUSTOM token rotation layer.
-- For most cases, you can skip this and rely on Supabase Auth directly.
CREATE TABLE refresh_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  device_info text,
  ip_address  inet,
  expires_at  timestamptz NOT NULL,
  is_revoked  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN refresh_tokens.token_hash IS 'SHA-256 hash only — never store plaintext tokens.';
COMMENT ON COLUMN refresh_tokens.ip_address IS 'inet type — PostgreSQL native IP address type with validation.';

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);


-- ── verification_requests ──────────────────────────────────────────────────
CREATE TABLE verification_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type          verification_type NOT NULL,
  status        verification_status NOT NULL DEFAULT 'pending',
  document_url  text,       -- S3 path: business license, vet cert, kennel license
  reviewed_by   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  review_note   text,
  reviewed_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN verification_requests.document_url IS 'S3 path. Heavy asset — served via CloudFront.';

CREATE INDEX idx_verif_req_user_id ON verification_requests (user_id);
CREATE INDEX idx_verif_req_status  ON verification_requests (status);
CREATE UNIQUE INDEX idx_verif_req_user_type_pending
  ON verification_requests (user_id, type) WHERE status = 'pending';
  -- Partial unique index: only one pending request per type per user.

ALTER TABLE verification_requests ENABLE ROW LEVEL SECURITY;
