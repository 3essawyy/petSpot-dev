-- ==========================================
-- PetSpot — PostgreSQL / Supabase Database Schema
-- ==========================================
-- Target: Supabase (PostgreSQL 15+, Frankfurt region)
-- Run this file in the Supabase SQL Editor to bootstrap the full schema.
--
-- Conventions:
--   • UUID primary keys via gen_random_uuid()
--   • text[] for simple string arrays
--   • jsonb for complex/nested objects
--   • timestamptz everywhere (timezone-aware)
--   • PostGIS geography(Point, 4326) for geo columns
--   • COMMENT ON for column-level documentation
--   • Foreign keys inline with ON DELETE policies
--   • Indexes grouped after each table
-- ==========================================


-- ==========================================
-- EXTENSIONS
-- ==========================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";       -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "postgis";        -- geography columns, ST_DWithin, etc.
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- fuzzy text search (product/provider search)


-- ==========================================
-- CUSTOM TYPES (ENUMS)
-- ==========================================

-- Module 1: Pet Profiles
CREATE TYPE species AS ENUM (
  'dog', 'cat', 'bird', 'fish', 'rabbit', 'reptile', 'hamster', 'other'
);
CREATE TYPE gender AS ENUM ('male', 'female');
CREATE TYPE activity_status AS ENUM (
  'active', 'looking_for_playmates', 'available_for_breeding', 'retired', 'deceased'
);
CREATE TYPE profile_visibility AS ENUM ('public', 'friends_only', 'private');

-- Module 2: Matchmaking
CREATE TYPE match_type AS ENUM ('playdate', 'breeding');
CREATE TYPE match_status AS ENUM ('pending', 'matched', 'unmatched');
CREATE TYPE swipe_direction AS ENUM ('right', 'left');
CREATE TYPE playdate_status AS ENUM ('proposed', 'confirmed', 'completed', 'cancelled');
CREATE TYPE breeding_inquiry_status AS ENUM ('pending', 'accepted', 'declined');

-- Module 3: Marketplace
CREATE TYPE product_category AS ENUM (
  'food_and_treats', 'accessories', 'clothing', 'toys',
  'health_and_grooming', 'beds_and_housing', 'training'
);
CREATE TYPE order_status AS ENUM (
  'pending', 'paid', 'shipped', 'delivered', 'returned', 'cancelled'
);
CREATE TYPE payment_method AS ENUM ('card', 'mobile_wallet', 'cash_on_delivery');
CREATE TYPE subscription_frequency AS ENUM ('weekly', 'monthly');

-- Module 4: Services & Booking
CREATE TYPE service_type AS ENUM (
  'veterinary', 'grooming', 'training', 'sitting', 'walking', 'photography'
);
CREATE TYPE booking_status AS ENUM (
  'pending', 'confirmed', 'in_progress', 'completed', 'cancelled'
);
CREATE TYPE payment_status AS ENUM ('unpaid', 'prepaid', 'paid', 'refunded');

-- Module 5: Health & Records
CREATE TYPE condition_type AS ENUM ('allergy', 'chronic', 'other');
CREATE TYPE dose_status AS ENUM ('given', 'missed', 'skipped');

-- Module 6: Social Feed
CREATE TYPE content_type AS ENUM ('photo', 'video', 'carousel', 'text');
CREATE TYPE reaction_type AS ENUM ('paw', 'heart', 'laugh', 'wow');

-- Module 7: Lost & Found
CREATE TYPE missing_report_status AS ENUM ('active', 'found', 'archived');
CREATE TYPE found_report_status AS ENUM ('open', 'claimed');

-- Module 8: Messaging
CREATE TYPE thread_type AS ENUM ('direct', 'group');
CREATE TYPE thread_context AS ENUM ('match', 'booking', 'marketplace', 'general');
CREATE TYPE message_type AS ENUM (
  'text', 'image', 'voice', 'location', 'playdate_card', 'product_card'
);

-- Module 9: Auth & User Management
CREATE TYPE auth_provider AS ENUM ('email', 'google', 'apple', 'facebook', 'phone');
CREATE TYPE account_type AS ENUM ('pet_owner', 'service_provider', 'vendor');
CREATE TYPE user_role AS ENUM ('owner', 'service_provider', 'vendor', 'moderator', 'admin');
CREATE TYPE verification_type AS ENUM ('email', 'phone', 'id_document');
CREATE TYPE verification_status AS ENUM ('pending', 'approved', 'rejected');

-- Module 10: Admin & Trust & Safety
CREATE TYPE report_target_type AS ENUM ('user', 'post', 'message', 'listing', 'community_post');
CREATE TYPE report_reason AS ENUM (
  'spam', 'inappropriate_content', 'harassment', 'fraud',
  'animal_abuse', 'misleading_listing', 'other'
);
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'dismissed');
CREATE TYPE moderation_action_type AS ENUM ('warn', 'suspend', 'ban', 'content_remove');

-- Shared / Cross-Module
CREATE TYPE notification_action AS ENUM (
  'like', 'comment', 'follow', 'match', 'message',
  'booking_update', 'playdate_reminder', 'missing_pet_alert',
  'sighting', 'vaccine_reminder', 'medication_reminder',
  'order_update', 'system'
);
CREATE TYPE notification_entity AS ENUM (
  'post', 'comment', 'pet', 'match', 'playdate', 'booking',
  'missing_report', 'sighting', 'message', 'order',
  'vaccination', 'medication'
);


-- ==========================================
-- 1. USERS & AUTH (Module 9)
-- ==========================================
-- NOTE: Supabase Auth handles the core auth flow (sign-up, JWT, OAuth).
-- This "profiles" table extends auth.users with app-specific fields.
-- It is linked 1:1 to auth.users via id = auth.uid().
-- ==========================================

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


-- ==========================================
-- 1b. REFRESH TOKENS
-- ==========================================
-- NOTE: Supabase Auth manages its own refresh tokens internally.
-- This table is only needed if you implement a CUSTOM token rotation
-- layer on top (e.g., for a separate admin panel or external API).
-- For most cases, you can skip this table and rely on Supabase Auth.
-- ==========================================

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


-- ==========================================
-- 1c. VERIFICATION REQUESTS
-- ==========================================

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


-- ==========================================
-- 2. PET PROFILES (Module 1)
-- ==========================================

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


-- ==========================================
-- 3. MATCHMAKING (Module 2)
-- ==========================================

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


CREATE TABLE matches (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_a_id            uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  pet_b_id            uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  match_type          match_type NOT NULL,
  status              match_status NOT NULL DEFAULT 'pending',
  compatibility_score real,    -- 0.0–1.0, cached, recomputed by background job

  thread_id           uuid,    -- FK added after threads table is created (below)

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


-- ==========================================
-- 4. MARKETPLACE (Module 3)
-- ==========================================

CREATE TABLE products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title         text NOT NULL,
  description   text,
  category      product_category NOT NULL,
  species_tags  species[],     -- native enum array: enables "For Your Pets" personalization
  breed_tags    text[],        -- finer-grained breed-level recommendations

  base_price    numeric(10,2) NOT NULL,
  variants      jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "name": "Size", "options": [{ "label": "Small", "price_override": 149.99, "stock_qty": 20 }] }]

  stock_qty     integer NOT NULL DEFAULT 0,
  images        text[] NOT NULL,  -- array of S3/CloudFront URLs, first = primary

  is_secondhand boolean NOT NULL DEFAULT false,
  is_active     boolean NOT NULL DEFAULT true,

  rating_avg    real NOT NULL DEFAULT 0,
  review_count  integer NOT NULL DEFAULT 0,

  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN products.base_price IS 'Price in EGP. numeric(10,2) for exact currency math — never use float for money.';
COMMENT ON COLUMN products.species_tags IS 'Native PostgreSQL enum array. Enables efficient containment queries: WHERE species_tags @> ARRAY[''dog'']::species[]';
COMMENT ON COLUMN products.images IS 'text[] — simple URL array. Heavy assets served via CloudFront Cairo edge.';

CREATE INDEX idx_products_seller_id     ON products (seller_id);
CREATE INDEX idx_products_category      ON products (category);
CREATE INDEX idx_products_species_tags  ON products USING GIN (species_tags);
CREATE INDEX idx_products_is_secondhand ON products (is_secondhand) WHERE is_active = true;
CREATE INDEX idx_products_rating        ON products (rating_avg DESC) WHERE is_active = true;
CREATE INDEX idx_products_title_trgm    ON products USING GIN (title gin_trgm_ops);
-- pg_trgm index: enables fuzzy/partial text search on product titles.


CREATE TABLE orders (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  items             jsonb NOT NULL,
  -- Snapshot at purchase time — immune to later product edits:
  -- [{ "product_id": "...", "seller_id": "...", "title": "...",
  --    "variant_label": "Small", "qty": 2, "unit_price": 149.99, "subtotal": 299.98 }]

  total_price       numeric(10,2) NOT NULL,

  delivery_address  jsonb NOT NULL,
  -- Snapshot: { "street": "...", "city": "...", "governorate": "...",
  --             "postal_code": "...", "phone": "..." }

  payment_method    payment_method NOT NULL,
  payment_reference text,      -- gateway transaction ID (Fawry / Paymob / Stripe)

  status            order_status NOT NULL DEFAULT 'pending',
  tracking_number   text,
  shipped_at        timestamptz,
  delivered_at      timestamptz,

  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN orders.items IS 'jsonb snapshot — product data frozen at purchase time. Prevents price/title drift.';
COMMENT ON COLUMN orders.total_price IS 'numeric(10,2) for exact EGP currency math.';

CREATE INDEX idx_orders_buyer_id   ON orders (buyer_id);
CREATE INDEX idx_orders_status     ON orders (status);
CREATE INDEX idx_orders_created_at ON orders (created_at DESC);


CREATE TABLE product_subscriptions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id           uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  product_id         uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  frequency          subscription_frequency NOT NULL,
  quantity           integer NOT NULL DEFAULT 1,
  next_delivery_date date NOT NULL,
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_prod_sub_buyer      ON product_subscriptions (buyer_id);
CREATE INDEX idx_prod_sub_next_date  ON product_subscriptions (next_delivery_date) WHERE is_active = true;


CREATE TABLE product_reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text,
  photos      text[],      -- photo review URLs via CloudFront
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_prod_rev_unique ON product_reviews (product_id, order_id, reviewer_id);
CREATE INDEX idx_prod_rev_product       ON product_reviews (product_id);


CREATE TABLE seller_reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_seller_rev_unique ON seller_reviews (seller_id, order_id, reviewer_id);
CREATE INDEX idx_seller_rev_seller        ON seller_reviews (seller_id);


-- ==========================================
-- 5. SERVICES & BOOKING (Module 4)
-- ==========================================

CREATE TABLE service_providers (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  business_name    text NOT NULL,
  service_types    service_type[] NOT NULL,
  species_handled  species[] NOT NULL,

  location         geography(Point, 4326) NOT NULL,
  location_address text,

  bio              text,
  certifications   jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "name": "Vet License", "document_url": "s3://...", "verified": true }]
  photos           text[],    -- S3/CloudFront URLs

  rating_avg       real NOT NULL DEFAULT 0,
  review_count     integer NOT NULL DEFAULT 0,
  response_time_hours real,

  is_verified      boolean NOT NULL DEFAULT false,
  is_emergency_available boolean NOT NULL DEFAULT false,
  emergency_phone  text,

  commission_rate  numeric(4,3) NOT NULL DEFAULT 0.100,  -- 10% default

  created_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN service_providers.location IS 'PostGIS point. Enables ST_DWithin radius queries for map-based and list-based discovery.';
COMMENT ON COLUMN service_providers.is_emergency_available IS 'For vets: shown in Emergency tab. Combined with location for "nearest open vet" query.';
COMMENT ON COLUMN service_providers.commission_rate IS 'numeric(4,3) allows values like 0.100 (10%), 0.150 (15%). Platform revenue per booking.';

CREATE INDEX idx_sp_location    ON service_providers USING GIST (location);
CREATE INDEX idx_sp_verified    ON service_providers (is_verified) WHERE is_verified = true;
CREATE INDEX idx_sp_emergency   ON service_providers (is_emergency_available) WHERE is_emergency_available = true;
CREATE INDEX idx_sp_rating      ON service_providers (rating_avg DESC);
CREATE INDEX idx_sp_svc_types   ON service_providers USING GIN (service_types);


CREATE TABLE service_listings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id     uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  service_type    service_type NOT NULL,
  title           text NOT NULL,
  description     text,
  price           numeric(10,2) NOT NULL,
  duration_minutes integer NOT NULL,
  species_tags    species[],
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_svc_listing_provider ON service_listings (provider_id);
CREATE INDEX idx_svc_listing_type     ON service_listings (service_type) WHERE is_active = true;


CREATE TABLE bookings (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id            uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  provider_id         uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  service_listing_id  uuid NOT NULL REFERENCES service_listings(id) ON DELETE RESTRICT,
  pet_id              uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,

  date_time           timestamptz NOT NULL,
  end_time            timestamptz,    -- calculated: date_time + duration_minutes

  status              booking_status NOT NULL DEFAULT 'pending',
  payment_status      payment_status NOT NULL DEFAULT 'unpaid',
  payment_reference   text,

  notes               text,

  is_recurring        boolean NOT NULL DEFAULT false,
  recurrence_rule     text,          -- RRULE string (e.g., "FREQ=WEEKLY;BYDAY=MO")

  cancellation_reason text,
  cancelled_at        timestamptz,
  completed_at        timestamptz,

  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN bookings.end_time IS 'Derived from date_time + service_listings.duration_minutes. Stored for efficient overlap queries.';
COMMENT ON COLUMN bookings.recurrence_rule IS 'iCal RRULE format. Null for one-off bookings. App layer expands into individual booking instances.';

CREATE INDEX idx_bookings_owner       ON bookings (owner_id);
CREATE INDEX idx_bookings_provider    ON bookings (provider_id);
CREATE INDEX idx_bookings_pet         ON bookings (pet_id);
CREATE INDEX idx_bookings_status      ON bookings (status);
CREATE INDEX idx_bookings_datetime    ON bookings (provider_id, date_time);
-- Compound index for double-booking prevention: check overlap within a provider's schedule.

-- Exclusion constraint for double-booking prevention (requires btree_gist extension)
-- Uncomment if you want DB-level enforcement:
-- CREATE EXTENSION IF NOT EXISTS btree_gist;
-- ALTER TABLE bookings ADD CONSTRAINT no_double_booking
--   EXCLUDE USING GIST (
--     provider_id WITH =,
--     tstzrange(date_time, end_time) WITH &&
--   ) WHERE (status NOT IN ('cancelled'));


CREATE TABLE provider_availability (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  date        date NOT NULL,
  slots       jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Format: [{ "start_time": "09:00", "end_time": "09:30", "is_booked": false, "booking_id": null }]
  is_blocked  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_prov_avail_unique ON provider_availability (provider_id, date);
CREATE INDEX idx_prov_avail_date          ON provider_availability (date);


CREATE TABLE booking_reviews (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  provider_id       uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  reviewer_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating            smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body              text,
  provider_response text,
  responded_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_booking_rev_provider ON booking_reviews (provider_id);


CREATE TABLE walk_tracking (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  provider_id   uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  pet_id        uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,

  check_in_at   timestamptz,
  check_out_at  timestamptz,

  route_points  jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "lat": 30.0444, "lng": 31.2357, "timestamp": "2026-..." }]
  -- GPS breadcrumb trail streamed via WebSocket/MQTT during walk.
  distance_km   real,

  photo_updates jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "url": "s3://...", "caption": "...", "sent_at": "..." }]
  -- Mid-walk photos sent to owner via push notification.

  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE walk_tracking IS 'Live GPS tracking for dog walking service. Latency-sensitive — consider a dedicated MQTT relay if Supabase Realtime latency (Frankfurt) is unacceptable.';


-- ==========================================
-- 6. HEALTH & RECORDS (Module 5)
-- ==========================================

CREATE TABLE vet_visits (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id      uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  date        date NOT NULL,
  clinic      text,
  vet_name    text,
  reason      text,
  diagnosis   text,
  treatment   text,
  attachments jsonb DEFAULT '[]'::jsonb,
  -- Format: [{ "url": "s3://...", "filename": "blood_test.pdf", "type": "pdf" }]
  -- Prescriptions, test results, X-rays — heavy assets via CloudFront.
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE vet_visits IS 'Digital health passport entries. Exportable as PDF via Edge Function (Puppeteer/WeasyPrint). Encrypted at rest by Supabase.';

CREATE INDEX idx_vet_visits_pet  ON vet_visits (pet_id);
CREATE INDEX idx_vet_visits_date ON vet_visits (pet_id, date DESC);


CREATE TABLE vaccinations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id        uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  vaccine_name  text NOT NULL,
  date_given    date NOT NULL,
  batch_number  text,
  clinic        text,
  next_due_date date,
  is_verified   boolean NOT NULL DEFAULT false,
  verified_by   uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reminder_sent boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN vaccinations.next_due_date IS 'Booster due date. Edge Function cron job queries: WHERE next_due_date BETWEEN now() AND now() + interval ''7 days'' AND NOT reminder_sent';
COMMENT ON COLUMN vaccinations.is_verified IS 'Vet-verified. Unlocks "Vaccinated" badge on pet profile. Required for breeding mode.';

CREATE INDEX idx_vacc_pet          ON vaccinations (pet_id);
CREATE INDEX idx_vacc_due_reminder ON vaccinations (next_due_date)
  WHERE NOT reminder_sent AND next_due_date IS NOT NULL;


CREATE TABLE medications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id     uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  drug_name  text NOT NULL,
  dose       text NOT NULL,
  frequency  text NOT NULL,
  start_date date NOT NULL,
  end_date   date,
  is_active  boolean NOT NULL DEFAULT true,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_meds_pet        ON medications (pet_id);
CREATE INDEX idx_meds_pet_active ON medications (pet_id) WHERE is_active = true;


CREATE TABLE medication_doses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id uuid NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  pet_id        uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  scheduled_at  timestamptz NOT NULL,
  status        dose_status NOT NULL,
  recorded_at   timestamptz,

  CONSTRAINT dose_recorded_when_not_pending CHECK (
    (status = 'given' AND recorded_at IS NOT NULL) OR
    (status = 'missed') OR
    (status = 'skipped' AND recorded_at IS NOT NULL)
  )
);

CREATE INDEX idx_med_doses_pet_sched ON medication_doses (pet_id, scheduled_at);
CREATE INDEX idx_med_doses_med       ON medication_doses (medication_id);


CREATE TABLE weight_entries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id     uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  weight_kg  real NOT NULL,
  date       date NOT NULL,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_weight_pet_date ON weight_entries (pet_id, date);


CREATE TABLE health_conditions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id          uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  condition_type  condition_type NOT NULL,
  name            text NOT NULL,
  description     text,
  diagnosed_date  date,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_health_cond_pet        ON health_conditions (pet_id);
CREATE INDEX idx_health_cond_pet_active ON health_conditions (pet_id) WHERE is_active = true;


CREATE TABLE health_access_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id      uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  owner_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  access_code text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  is_used     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE health_access_links IS 'Temporary vet access to full pet health records. Owner generates code, vet enters it. Auto-expires.';

CREATE INDEX idx_health_link_code    ON health_access_links (access_code);
CREATE INDEX idx_health_link_expires ON health_access_links (expires_at) WHERE NOT is_used;


-- ==========================================
-- 7. SOCIAL FEED (Module 6)
-- ==========================================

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

CREATE INDEX idx_stories_author    ON stories (author_id);
CREATE INDEX idx_stories_expires   ON stories (expires_at);
-- Background job: DELETE FROM stories WHERE expires_at < now();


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


CREATE TABLE post_likes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id    uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reaction   reaction_type DEFAULT 'paw',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_post_likes_unique ON post_likes (user_id, post_id);
CREATE INDEX idx_post_likes_post         ON post_likes (post_id);


CREATE TABLE post_saves (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id         uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  collection_name text NOT NULL DEFAULT 'Saved',
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_post_saves_unique ON post_saves (user_id, post_id);
CREATE INDEX idx_post_saves_user          ON post_saves (user_id);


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


CREATE TABLE community_members (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_admin     boolean NOT NULL DEFAULT false,
  joined_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_comm_member_unique ON community_members (community_id, user_id);
CREATE INDEX idx_comm_member_user          ON community_members (user_id);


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


-- ==========================================
-- 7b. SOCIAL GRAPH
-- ==========================================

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


CREATE TABLE blocks (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT no_self_block CHECK (blocker_id != blocked_id)
);

CREATE UNIQUE INDEX idx_blocks_pair    ON blocks (blocker_id, blocked_id);
CREATE INDEX idx_blocks_blocker        ON blocks (blocker_id);


-- ==========================================
-- 8. LOST & FOUND (Module 7)
-- ==========================================

CREATE TABLE missing_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id          uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_seen_location geography(Point, 4326) NOT NULL,
  last_seen_at    timestamptz NOT NULL,
  description     text,
  status          missing_report_status NOT NULL DEFAULT 'active',
  alert_radius_km real NOT NULL DEFAULT 5,

  poster_url      text,     -- auto-generated missing poster image via Edge Function

  sighting_count  integer NOT NULL DEFAULT 0,
  found_at        timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN missing_reports.last_seen_location IS 'PostGIS point. Used with ST_DWithin(location, last_seen_location, alert_radius_km * 1000) to find nearby users for push broadcast.';
COMMENT ON COLUMN missing_reports.poster_url IS 'Auto-generated shareable image (pet photo + details). Composed server-side via Sharp/Canvas Edge Function → S3 → CloudFront.';

CREATE INDEX idx_missing_owner     ON missing_reports (owner_id);
CREATE INDEX idx_missing_pet       ON missing_reports (pet_id);
CREATE INDEX idx_missing_status    ON missing_reports (status) WHERE status = 'active';
CREATE INDEX idx_missing_location  ON missing_reports USING GIST (last_seen_location);
CREATE INDEX idx_missing_created   ON missing_reports (created_at DESC);


CREATE TABLE sightings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   uuid NOT NULL REFERENCES missing_reports(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  location    geography(Point, 4326) NOT NULL,
  photo_url   text,
  description text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sightings_report   ON sightings (report_id);
CREATE INDEX idx_sightings_location ON sightings USING GIST (location);


CREATE TABLE found_reports (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  finder_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  species           species NOT NULL,
  description       text NOT NULL,
  photo_url         text,
  location          geography(Point, 4326) NOT NULL,
  holding_situation text,

  matched_report_id uuid REFERENCES missing_reports(id) ON DELETE SET NULL,
  auto_match_score  real,

  status            found_report_status NOT NULL DEFAULT 'open',
  claimed_by        uuid REFERENCES profiles(id) ON DELETE SET NULL,
  claimed_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_found_finder    ON found_reports (finder_id);
CREATE INDEX idx_found_species   ON found_reports (species) WHERE status = 'open';
CREATE INDEX idx_found_location  ON found_reports USING GIST (location);
CREATE INDEX idx_found_status    ON found_reports (status);


-- ==========================================
-- 9. MESSAGING (Module 8)
-- ==========================================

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

-- Now add the deferred FK from matches → threads
ALTER TABLE matches
  ADD CONSTRAINT fk_matches_thread
  FOREIGN KEY (thread_id) REFERENCES threads(id) ON DELETE SET NULL;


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

CREATE INDEX idx_messages_thread       ON messages (thread_id);
CREATE INDEX idx_messages_thread_chrono ON messages (thread_id, created_at);
CREATE INDEX idx_messages_sender       ON messages (sender_id);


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


-- ==========================================
-- 10. SYSTEM & MODERATION (Module 10)
-- ==========================================

CREATE TABLE notifications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  actor_id     uuid REFERENCES profiles(id) ON DELETE SET NULL,

  type         notification_action NOT NULL,
  entity_id    uuid,
  entity_type  notification_entity NOT NULL,

  title        text,
  body         text,
  image_url    text,

  is_read      boolean NOT NULL DEFAULT false,
  is_push_sent boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notif_recipient        ON notifications (recipient_id);
CREATE INDEX idx_notif_recipient_unread ON notifications (recipient_id) WHERE NOT is_read;
CREATE INDEX idx_notif_recipient_chrono ON notifications (recipient_id, created_at DESC);


CREATE TABLE reports (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_type  report_target_type NOT NULL,
  target_id    uuid NOT NULL,
  reason       report_reason NOT NULL,
  description  text,
  status       report_status NOT NULL DEFAULT 'pending',

  action_taken text,
  resolver_id  uuid REFERENCES profiles(id) ON DELETE SET NULL,
  resolved_at  timestamptz,

  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_status     ON reports (status);
CREATE INDEX idx_reports_reporter   ON reports (reporter_id);
CREATE INDEX idx_reports_target     ON reports (target_type, target_id);
CREATE INDEX idx_reports_resolver   ON reports (resolver_id) WHERE resolver_id IS NOT NULL;


CREATE TABLE moderation_actions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_user_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action_type       moderation_action_type NOT NULL,
  reason            text NOT NULL,
  related_report_id uuid REFERENCES reports(id) ON DELETE SET NULL,
  duration_days     integer,
  expires_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mod_actions_target    ON moderation_actions (target_user_id);
CREATE INDEX idx_mod_actions_moderator ON moderation_actions (moderator_id);
CREATE INDEX idx_mod_actions_expires   ON moderation_actions (expires_at)
  WHERE expires_at IS NOT NULL AND action_type = 'suspend';
  -- Background job: auto-lift expired suspensions.


-- APPEND-ONLY audit log — no UPDATE or DELETE permitted.
-- Enforce via RLS or revoke UPDATE/DELETE grants.
CREATE TABLE audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action      text NOT NULL,
  target_type text NOT NULL,
  target_id   uuid NOT NULL,
  metadata    jsonb,
  ip_address  inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE audit_logs IS 'APPEND-ONLY. Revoke UPDATE and DELETE on this table. All admin/moderator actions logged immutably.';

CREATE INDEX idx_audit_actor     ON audit_logs (actor_id);
CREATE INDEX idx_audit_target    ON audit_logs (target_id);
CREATE INDEX idx_audit_action    ON audit_logs (action);
CREATE INDEX idx_audit_timestamp ON audit_logs (created_at DESC);


CREATE TABLE feature_flags (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key                  text NOT NULL UNIQUE,
  description          text,
  is_enabled           boolean NOT NULL DEFAULT false,
  enabled_for_roles    user_role[] DEFAULT '{}',
  enabled_for_regions  text[] DEFAULT '{}',
  enabled_for_user_ids uuid[] DEFAULT '{}',
  rollout_percentage   smallint CHECK (rollout_percentage BETWEEN 0 AND 100),
  updated_by           uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  created_at           timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN feature_flags.enabled_for_regions IS 'ISO 3166-1 alpha-2 codes. E.g., {"EG","SA"}. Breeding mode gated per region due to legal requirements.';
COMMENT ON COLUMN feature_flags.rollout_percentage IS 'Hash user ID to 0–99, compare to this value. Enables gradual rollout without explicit user lists.';

CREATE INDEX idx_ff_key ON feature_flags (key);


CREATE TABLE blocked_keywords (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword    text NOT NULL UNIQUE,
  category   text,      -- 'profanity', 'spam', 'external_contact'
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_blocked_kw_active ON blocked_keywords (is_active) WHERE is_active = true;


-- ==========================================
-- ROW LEVEL SECURITY (RLS) — Policy Stubs
-- ==========================================
-- Enable RLS on all tables. Policies below are stubs — expand per your access patterns.
-- Supabase enforces RLS automatically when accessed via the client SDK (anon/authenticated roles).

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE playdates ENABLE ROW LEVEL SECURITY;
ALTER TABLE breeding_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE walk_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE vet_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE vaccinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_doses ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_access_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE missing_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE sightings ENABLE ROW LEVEL SECURITY;
ALTER TABLE found_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE thread_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_keywords ENABLE ROW LEVEL SECURITY;

-- Example policies (profiles table):

-- Users can read any non-private profile
CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (NOT is_private OR id = auth.uid());

-- Users can only update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Auto-insert profile on signup (via trigger or Supabase hook)
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Example policies (pets table):

CREATE POLICY "Public pets are viewable"
  ON pets FOR SELECT
  USING (visibility = 'public' OR owner_id = auth.uid());

CREATE POLICY "Owners manage their own pets"
  ON pets FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Example policies (health records — owner-only by default):

CREATE POLICY "Owners view own pet health records"
  ON vet_visits FOR SELECT
  USING (
    pet_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
  );

-- NOTE: Expand RLS policies for each table based on your access patterns.
-- Service providers need read access to bookings where they are the provider.
-- Admins/moderators need broader access — use roles array check:
--   auth.uid() IN (SELECT id FROM profiles WHERE 'admin' = ANY(roles))


-- ==========================================
-- HELPER FUNCTIONS & TRIGGERS
-- ==========================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_pets_updated_at BEFORE UPDATE ON pets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_prod_subs_updated_at BEFORE UPDATE ON product_subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();


-- Auto-increment/decrement counters (example: followers)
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


-- Auto-increment pet_count on profiles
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


-- Auto-update product rating_avg on new review
CREATE OR REPLACE FUNCTION update_product_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE products SET
    rating_avg = (SELECT COALESCE(AVG(rating), 0) FROM product_reviews WHERE product_id = NEW.product_id),
    review_count = (SELECT COUNT(*) FROM product_reviews WHERE product_id = NEW.product_id)
  WHERE id = NEW.product_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_product_rating
  AFTER INSERT OR DELETE ON product_reviews
  FOR EACH ROW EXECUTE FUNCTION update_product_rating();


-- Auto-update service_provider rating_avg on new booking review
CREATE OR REPLACE FUNCTION update_provider_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE service_providers SET
    rating_avg = (SELECT COALESCE(AVG(rating), 0) FROM booking_reviews WHERE provider_id = NEW.provider_id),
    review_count = (SELECT COUNT(*) FROM booking_reviews WHERE provider_id = NEW.provider_id)
  WHERE id = NEW.provider_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_provider_rating
  AFTER INSERT OR DELETE ON booking_reviews
  FOR EACH ROW EXECUTE FUNCTION update_provider_rating();
