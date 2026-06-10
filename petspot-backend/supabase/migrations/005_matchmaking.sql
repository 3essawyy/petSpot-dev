-- ==========================================
-- Migration 005: Matchmaking (Module 2)
-- ==========================================
-- Depends on: 003 (pets), 004 (threads)
-- ==========================================

-- ── swipes ─────────────────────────────────────────────────────────────────
CREATE TABLE swipes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  swiper_pet_id  uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  swiped_pet_id  uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  direction      swipe_direction NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT no_self_swipe CHECK (swiper_pet_id != swiped_pet_id)
);

CREATE UNIQUE INDEX idx_swipes_pair   ON swipes (swiper_pet_id, swiped_pet_id);
CREATE INDEX idx_swipes_swiped        ON swipes (swiped_pet_id) WHERE direction = 'right';
-- Partial index: only right-swipes matter for mutual match detection.

ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;


-- ── matches ────────────────────────────────────────────────────────────────
CREATE TABLE matches (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_a_id            uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  pet_b_id            uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  match_type          match_type NOT NULL,
  status              match_status NOT NULL DEFAULT 'pending',
  compatibility_score real,    -- 0.0–1.0, cached, recomputed by background job

  thread_id           uuid REFERENCES threads(id) ON DELETE SET NULL,

  created_at          timestamptz NOT NULL DEFAULT now(),
  unmatched_at        timestamptz,

  CONSTRAINT ordered_pet_pair CHECK (pet_a_id < pet_b_id)
  -- Enforces canonical ordering: always store smaller UUID first.
  -- Prevents duplicate (A,B) vs (B,A) pairs.
);

COMMENT ON COLUMN matches.compatibility_score IS 'Computed from shared personality_tags, temperament compatibility, breed rules. Cached; recomputed by Edge Function on profile changes.';
COMMENT ON CONSTRAINT ordered_pet_pair ON matches IS 'Canonical ordering prevents duplicate match records. Always store the lexicographically smaller UUID as pet_a_id.';

CREATE UNIQUE INDEX idx_matches_pair   ON matches (pet_a_id, pet_b_id);
CREATE INDEX idx_matches_pet_a         ON matches (pet_a_id);
CREATE INDEX idx_matches_pet_b         ON matches (pet_b_id);
CREATE INDEX idx_matches_status        ON matches (status);

ALTER TABLE matches ENABLE ROW LEVEL SECURITY;


-- ── playdates ──────────────────────────────────────────────────────────────
CREATE TABLE playdates (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id      uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  proposed_by   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date_time     timestamptz NOT NULL,
  location_name text,
  location      geography(Point, 4326),
  status        playdate_status NOT NULL DEFAULT 'proposed',
  notes         text,

  rating_a      smallint CHECK (rating_a BETWEEN 1 AND 5),
  rating_b      smallint CHECK (rating_b BETWEEN 1 AND 5),

  reminder_sent boolean NOT NULL DEFAULT false,

  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN playdates.reminder_sent IS 'Set true by the reminder Edge Function 1 hour before date_time. Prevents duplicate push notifications.';

CREATE INDEX idx_playdates_match_id  ON playdates (match_id);
CREATE INDEX idx_playdates_status    ON playdates (status);
CREATE INDEX idx_playdates_date_time ON playdates (date_time)
  WHERE status IN ('proposed', 'confirmed');
  -- Partial index: only upcoming playdates matter for reminder queries.

ALTER TABLE playdates ENABLE ROW LEVEL SECURITY;


-- ── breeding_inquiries ─────────────────────────────────────────────────────
CREATE TABLE breeding_inquiries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id        uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  inquirer_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message         text,
  health_cert_url text,      -- S3/CloudFront URL
  pedigree_info   jsonb,
  -- Format: { "sire": "...", "dam": "...", "generation_depth": 3, "registry": "..." }
  status          breeding_inquiry_status NOT NULL DEFAULT 'pending',
  created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN breeding_inquiries.health_cert_url IS 'Vet-verified health certificate. Required for breeding mode. Heavy asset via CloudFront.';

CREATE INDEX idx_breed_inq_match_id ON breeding_inquiries (match_id);
CREATE INDEX idx_breed_inq_status   ON breeding_inquiries (status);

ALTER TABLE breeding_inquiries ENABLE ROW LEVEL SECURITY;
