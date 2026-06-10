-- ==========================================
-- Migration 004: Social Feed & Graph (Module 6)
-- ==========================================
-- Depends on: 002 (profiles), 003 (pets)
-- Note: threads table also lives here (needed by matchmaking's thread_id FK in 005)
-- ==========================================

-- ── posts ──────────────────────────────────────────────────────────────────
CREATE TABLE posts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pet_id             uuid REFERENCES pets(id) ON DELETE SET NULL,
  content_type       content_type NOT NULL,
  media_urls         text[],       -- S3/CloudFront URLs. Videos transcoded to multiple resolutions.
  caption            text,
  location           text,
  hashtags           text[] DEFAULT '{}',
  mentioned_user_ids uuid[] DEFAULT '{}',

  like_count         integer NOT NULL DEFAULT 0,
  comment_count      integer NOT NULL DEFAULT 0,
  share_count        integer NOT NULL DEFAULT 0,
  save_count         integer NOT NULL DEFAULT 0,

  is_hidden          boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN posts.hashtags IS 'Extracted from caption on save. GIN-indexed for hashtag search and trending aggregation.';
COMMENT ON COLUMN posts.media_urls IS 'Heavy assets via CloudFront Cairo edge. Videos run through transcode pipeline (FFmpeg Edge Function → S3 → CloudFront).';

CREATE INDEX idx_posts_author     ON posts (author_id);
CREATE INDEX idx_posts_pet        ON posts (pet_id) WHERE pet_id IS NOT NULL;
CREATE INDEX idx_posts_created_at ON posts (created_at DESC);
CREATE INDEX idx_posts_hashtags   ON posts USING GIN (hashtags);

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;


-- ── stories ────────────────────────────────────────────────────────────────
CREATE TABLE stories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  media_url  text NOT NULL,
  media_type text NOT NULL,   -- 'image' or 'video'
  expires_at timestamptz NOT NULL,
  view_count integer NOT NULL DEFAULT 0,
  reactions  jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "user_id": "...", "reaction": "paw", "created_at": "..." }]
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_stories_author  ON stories (author_id);
CREATE INDEX idx_stories_expires ON stories (expires_at);
-- Background job: DELETE FROM stories WHERE expires_at < now();

ALTER TABLE stories ENABLE ROW LEVEL SECURITY;


-- ── comments ───────────────────────────────────────────────────────────────
CREATE TABLE comments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id            uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body               text NOT NULL,
  parent_comment_id  uuid REFERENCES comments(id) ON DELETE CASCADE,
  mentioned_user_ids uuid[] DEFAULT '{}',
  like_count         integer NOT NULL DEFAULT 0,
  is_hidden          boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN comments.parent_comment_id IS 'Self-reference for one-level-deep threading. ENFORCE MAX_DEPTH=1 at app layer — reject replies to replies.';

CREATE INDEX idx_comments_post       ON comments (post_id);
CREATE INDEX idx_comments_post_chrono ON comments (post_id, created_at);

ALTER TABLE comments ENABLE ROW LEVEL SECURITY;


-- ── post_likes ─────────────────────────────────────────────────────────────
CREATE TABLE post_likes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reaction   reaction_type DEFAULT 'paw',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_post_likes_unique ON post_likes (user_id, post_id);
CREATE INDEX idx_post_likes_post         ON post_likes (post_id);

ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;


-- ── post_saves ─────────────────────────────────────────────────────────────
CREATE TABLE post_saves (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id         uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  collection_name text NOT NULL DEFAULT 'Saved',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_post_saves_unique ON post_saves (user_id, post_id);
CREATE INDEX idx_post_saves_user          ON post_saves (user_id);

ALTER TABLE post_saves ENABLE ROW LEVEL SECURITY;


-- ── communities ────────────────────────────────────────────────────────────
CREATE TABLE communities (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  description     text,
  species_tag     species,
  breed_tag       text,
  topic           text,
  cover_photo_url text,
  admin_ids       uuid[] NOT NULL,
  member_count    integer NOT NULL DEFAULT 0,
  is_private      boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_communities_species ON communities (species_tag) WHERE species_tag IS NOT NULL;
CREATE INDEX idx_communities_popular ON communities (member_count DESC);

ALTER TABLE communities ENABLE ROW LEVEL SECURITY;


-- ── community_members ──────────────────────────────────────────────────────
CREATE TABLE community_members (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_admin     boolean NOT NULL DEFAULT false,
  joined_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_comm_member_unique ON community_members (community_id, user_id);
CREATE INDEX idx_comm_member_user          ON community_members (user_id);

ALTER TABLE community_members ENABLE ROW LEVEL SECURITY;


-- ── community_posts ────────────────────────────────────────────────────────
CREATE TABLE community_posts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id  uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  author_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content       text,
  media_urls    text[],
  is_pinned     boolean NOT NULL DEFAULT false,
  like_count    integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  is_hidden     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_comm_posts_community ON community_posts (community_id, is_pinned DESC, created_at DESC);
CREATE INDEX idx_comm_posts_author    ON community_posts (author_id);

ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;


-- ── challenges & submissions ───────────────────────────────────────────────
CREATE TABLE challenges (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title             text NOT NULL,
  description       text,
  cover_image_url   text,
  start_date        timestamptz NOT NULL,
  end_date          timestamptz NOT NULL,
  prize_description text,
  winner_ids        uuid[] DEFAULT '{}',
  submission_count  integer NOT NULL DEFAULT 0,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_challenges_active ON challenges (is_active) WHERE is_active = true;
CREATE INDEX idx_challenges_end    ON challenges (end_date);

ALTER TABLE challenges ENABLE ROW LEVEL SECURITY;


CREATE TABLE challenge_submissions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pet_id       uuid REFERENCES pets(id) ON DELETE SET NULL,
  media_url    text NOT NULL,
  caption      text,
  vote_count   integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_chall_sub_unique ON challenge_submissions (challenge_id, user_id);
CREATE INDEX idx_chall_sub_votes         ON challenge_submissions (challenge_id, vote_count DESC);

ALTER TABLE challenge_submissions ENABLE ROW LEVEL SECURITY;


-- ── Social Graph: follows & blocks ─────────────────────────────────────────
CREATE TABLE follows (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT no_self_follow CHECK (follower_id != following_id)
);

CREATE UNIQUE INDEX idx_follows_pair      ON follows (follower_id, following_id);
CREATE INDEX idx_follows_follower         ON follows (follower_id);
CREATE INDEX idx_follows_following        ON follows (following_id);

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;


CREATE TABLE blocks (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT no_self_block CHECK (blocker_id != blocked_id)
);

CREATE UNIQUE INDEX idx_blocks_pair    ON blocks (blocker_id, blocked_id);
CREATE INDEX idx_blocks_blocker        ON blocks (blocker_id);

ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;


-- ── follow_counts trigger on profiles ──────────────────────────────────────
CREATE OR REPLACE FUNCTION update_follow_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE profiles SET following_count = following_count + 1 WHERE id = NEW.follower_id;
    UPDATE profiles SET followers_count = followers_count + 1 WHERE id = NEW.following_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE profiles SET following_count = following_count - 1 WHERE id = OLD.follower_id;
    UPDATE profiles SET followers_count = followers_count - 1 WHERE id = OLD.following_id;
    RETURN OLD;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_follow_counts
  AFTER INSERT OR DELETE ON follows
  FOR EACH ROW EXECUTE FUNCTION update_follow_counts();


-- ── threads (messaging foundation — needed by matchmaking FK in 005) ────────
CREATE TABLE threads (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type         thread_type NOT NULL DEFAULT 'direct',
  participants uuid[] NOT NULL,

  context_type thread_context,
  context_id   uuid,

  -- Group chat fields (null for direct)
  group_name      text,
  group_photo_url text,
  group_admin_ids uuid[],

  last_message_preview text,
  last_message_at      timestamptz,

  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN threads.participants IS 'UUID array. For direct: exactly 2 users. For group: up to 50. GIN-indexed for "all threads containing user X" queries.';
COMMENT ON COLUMN threads.context_id IS 'Polymorphic reference: match id, booking id, or order id. Displayed as context card at top of chat UI.';

CREATE INDEX idx_threads_participants ON threads USING GIN (participants);
CREATE INDEX idx_threads_last_msg     ON threads (last_message_at DESC NULLS LAST);

ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
