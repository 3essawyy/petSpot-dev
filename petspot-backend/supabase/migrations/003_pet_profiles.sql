-- ==========================================
-- Migration 003: Pet Profiles (Module 1)
-- ==========================================
-- Depends on: 002 (profiles table, species/gender/activity_status/profile_visibility enums)
-- ==========================================

-- ── breeds ─────────────────────────────────────────────────────────────────
CREATE TABLE breeds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  species         species NOT NULL,
  name            text NOT NULL,
  avg_weight_kg   real,
  avg_lifespan_years smallint,
  size_category   text,      -- 'tiny', 'small', 'medium', 'large', 'giant'
  common_traits   text[],    -- native PG array for simple strings
  is_mixed        boolean NOT NULL DEFAULT false,
  registry_source text,      -- 'FCI', 'AKC', 'TICA', etc.
  created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE breeds IS 'Reference table seeded from public registries (FCI, AKC, TICA). Read-heavy, rarely written.';

CREATE UNIQUE INDEX idx_breeds_species_name ON breeds (species, name);
CREATE INDEX idx_breeds_species ON breeds (species);


-- ── pets ───────────────────────────────────────────────────────────────────
CREATE TABLE pets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name              text NOT NULL,
  species           species NOT NULL,
  breed_ids         uuid[],    -- references breeds.id; supports mixed breeds
  age_years         smallint,
  age_months        smallint,
  date_of_birth     date,
  gender            gender,
  weight_kg         real,
  is_neutered       boolean NOT NULL DEFAULT false,

  profile_photo_url text,      -- S3/CloudFront URL
  photos            jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "url": "...", "caption": "...", "uploaded_at": "..." }]
  intro_video_url   text,      -- S3/CloudFront URL

  bio               text,
  personality_tags  text[] DEFAULT '{}',
  -- Values: 'playful', 'shy', 'aggressive', 'kid_friendly', 'good_with_animals', 'trained', etc.

  activity_status   activity_status NOT NULL DEFAULT 'active',
  visibility        profile_visibility NOT NULL DEFAULT 'public',

  verification_badges text[] DEFAULT '{}',
  -- Values: 'vaccinated', 'vet_verified', 'licensed_breeder', 'microchipped'

  is_deceased       boolean NOT NULL DEFAULT false,

  qr_code_url       text,

  -- PostGIS geography column for location-based queries
  location          geography(Point, 4326),

  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN pets.breed_ids IS 'UUID array referencing breeds.id. Supports mixed breeds (multiple entries). App layer resolves breed details.';
COMMENT ON COLUMN pets.personality_tags IS 'Native text[] array. Used by matchmaking compatibility scoring. Index with GIN for containment queries (@>).';
COMMENT ON COLUMN pets.location IS 'PostGIS geography point (SRID 4326). Enables ST_DWithin radius queries for matchmaking and lost & found.';
COMMENT ON COLUMN pets.is_deceased IS 'Memorial mode. Soft-preserves profile and posts. Disables matchmaking and active features at app layer.';
COMMENT ON COLUMN pets.photos IS 'jsonb because each entry has multiple fields (url, caption, timestamp). Heavy assets served via CloudFront.';

CREATE INDEX idx_pets_owner_id        ON pets (owner_id);
CREATE INDEX idx_pets_species         ON pets (species);
CREATE INDEX idx_pets_activity_status ON pets (activity_status);
CREATE INDEX idx_pets_location        ON pets USING GIST (location);
CREATE INDEX idx_pets_personality     ON pets USING GIN (personality_tags);

CREATE TRIGGER trg_pets_updated_at BEFORE UPDATE ON pets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE pets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public pets are viewable"
  ON pets FOR SELECT
  USING (visibility = 'public' OR owner_id = auth.uid());

CREATE POLICY "Owners manage their own pets"
  ON pets FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());


-- ── pet_count trigger on profiles ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_pet_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE profiles SET pet_count = pet_count + 1 WHERE id = NEW.owner_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE profiles SET pet_count = pet_count - 1 WHERE id = OLD.owner_id;
    RETURN OLD;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_pet_count
  AFTER INSERT OR DELETE ON pets
  FOR EACH ROW EXECUTE FUNCTION update_pet_count();
