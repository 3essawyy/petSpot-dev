-- ==========================================
-- Migration 006: Messaging (Module 8)
-- ==========================================
-- Depends on: 004 (threads, profiles)
-- ==========================================

-- ── messages ───────────────────────────────────────────────────────────────
CREATE TABLE messages (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id     uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type          message_type NOT NULL DEFAULT 'text',
  content       text,

  media_url     text,     -- S3/CloudFront URL for image/video/voice
  location_data jsonb,
  -- Format: { "lat": 30.0444, "lng": 31.2357, "name": "Al-Azhar Park" }
  shared_entity jsonb,
  -- Format: { "type": "product"|"booking"|"pet"|"post", "id": "...", "title": "...", "thumbnail_url": "..." }

  read_by       jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "user_id": "...", "read_at": "..." }]
  delivered_to  jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "user_id": "...", "delivered_at": "..." }]

  is_deleted    boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN messages.read_by IS 'jsonb array enables read receipts (double tick). Updated via Supabase Realtime subscription.';

CREATE INDEX idx_messages_thread        ON messages (thread_id);
CREATE INDEX idx_messages_thread_chrono ON messages (thread_id, created_at);
CREATE INDEX idx_messages_sender        ON messages (sender_id);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;


-- ── thread_settings ────────────────────────────────────────────────────────
CREATE TABLE thread_settings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id    uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_muted     boolean NOT NULL DEFAULT false,
  is_pinned    boolean NOT NULL DEFAULT false,
  is_archived  boolean NOT NULL DEFAULT false,
  unread_count integer NOT NULL DEFAULT 0,
  last_read_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN thread_settings.unread_count IS 'Denormalized for instant inbox badge rendering. Incremented by message insert trigger, reset on read.';

CREATE UNIQUE INDEX idx_thread_settings_unique ON thread_settings (thread_id, user_id);
CREATE INDEX idx_thread_settings_user          ON thread_settings (user_id);

ALTER TABLE thread_settings ENABLE ROW LEVEL SECURITY;
