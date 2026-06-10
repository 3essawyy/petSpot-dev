-- ==========================================
-- Migration 007: Remaining Modules
-- ==========================================
-- Marketplace (Module 3), Services & Booking (Module 4),
-- Health & Records (Module 5), Lost & Found (Module 7),
-- Notifications, Admin & Moderation (Module 10)
-- Depends on: 002 (profiles), 003 (pets), 005 (matches/bookings FK chain)
-- ==========================================


-- ── MARKETPLACE (Module 3) ─────────────────────────────────────────────────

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

CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE products ENABLE ROW LEVEL SECURITY;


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

CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;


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

CREATE TRIGGER trg_prod_subs_updated_at BEFORE UPDATE ON product_subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE product_subscriptions ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE product_reviews ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE seller_reviews ENABLE ROW LEVEL SECURITY;


-- ── SERVICES & BOOKING (Module 4) ──────────────────────────────────────────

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
COMMENT ON COLUMN service_providers.commission_rate IS 'numeric(4,3) allows values like 0.100 (10%), 0.150 (15%). Platform revenue per booking.';

CREATE INDEX idx_sp_location    ON service_providers USING GIST (location);
CREATE INDEX idx_sp_verified    ON service_providers (is_verified) WHERE is_verified = true;
CREATE INDEX idx_sp_emergency   ON service_providers (is_emergency_available) WHERE is_emergency_available = true;
CREATE INDEX idx_sp_rating      ON service_providers (rating_avg DESC);
CREATE INDEX idx_sp_svc_types   ON service_providers USING GIN (service_types);

ALTER TABLE service_providers ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE service_listings ENABLE ROW LEVEL SECURITY;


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

CREATE INDEX idx_bookings_owner       ON bookings (owner_id);
CREATE INDEX idx_bookings_provider    ON bookings (provider_id);
CREATE INDEX idx_bookings_pet         ON bookings (pet_id);
CREATE INDEX idx_bookings_status      ON bookings (status);
CREATE INDEX idx_bookings_datetime    ON bookings (provider_id, date_time);

CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;


CREATE TABLE provider_availability (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  date        date NOT NULL,
  slots       jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_blocked  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_prov_avail_unique ON provider_availability (provider_id, date);
CREATE INDEX idx_prov_avail_date          ON provider_availability (date);

ALTER TABLE provider_availability ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE booking_reviews ENABLE ROW LEVEL SECURITY;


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


CREATE TABLE walk_tracking (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  provider_id   uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
  pet_id        uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,

  check_in_at   timestamptz,
  check_out_at  timestamptz,

  route_points  jsonb DEFAULT '[]'::jsonb,
  distance_km   real,

  photo_updates jsonb DEFAULT '[]'::jsonb,

  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE walk_tracking IS 'Live GPS tracking for dog walking service.';

ALTER TABLE walk_tracking ENABLE ROW LEVEL SECURITY;


-- ── HEALTH & RECORDS (Module 5) ────────────────────────────────────────────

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
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_vet_visits_pet  ON vet_visits (pet_id);
CREATE INDEX idx_vet_visits_date ON vet_visits (pet_id, date DESC);

ALTER TABLE vet_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view own pet health records"
  ON vet_visits FOR SELECT
  USING (pet_id IN (SELECT id FROM pets WHERE owner_id = auth.uid()));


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

CREATE INDEX idx_vacc_pet          ON vaccinations (pet_id);
CREATE INDEX idx_vacc_due_reminder ON vaccinations (next_due_date)
  WHERE NOT reminder_sent AND next_due_date IS NOT NULL;

ALTER TABLE vaccinations ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE medications ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE medication_doses ENABLE ROW LEVEL SECURITY;


CREATE TABLE weight_entries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id     uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  weight_kg  real NOT NULL,
  date       date NOT NULL,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_weight_pet_date ON weight_entries (pet_id, date);

ALTER TABLE weight_entries ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE health_conditions ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE health_access_links ENABLE ROW LEVEL SECURITY;


-- ── LOST & FOUND (Module 7) ────────────────────────────────────────────────

CREATE TABLE missing_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id          uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  owner_id        uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  last_seen_location geography(Point, 4326) NOT NULL,
  last_seen_at    timestamptz NOT NULL,
  description     text,
  status          missing_report_status NOT NULL DEFAULT 'active',
  alert_radius_km real NOT NULL DEFAULT 5,
  poster_url      text,
  sighting_count  integer NOT NULL DEFAULT 0,
  found_at        timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_missing_owner     ON missing_reports (owner_id);
CREATE INDEX idx_missing_pet       ON missing_reports (pet_id);
CREATE INDEX idx_missing_status    ON missing_reports (status) WHERE status = 'active';
CREATE INDEX idx_missing_location  ON missing_reports USING GIST (last_seen_location);
CREATE INDEX idx_missing_created   ON missing_reports (created_at DESC);

ALTER TABLE missing_reports ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE sightings ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE found_reports ENABLE ROW LEVEL SECURITY;


-- ── NOTIFICATIONS & ADMIN (Module 10) ─────────────────────────────────────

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

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;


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

ALTER TABLE moderation_actions ENABLE ROW LEVEL SECURITY;


-- APPEND-ONLY audit log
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

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;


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

CREATE INDEX idx_ff_key ON feature_flags (key);

ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;


CREATE TABLE blocked_keywords (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword    text NOT NULL UNIQUE,
  category   text,
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_blocked_kw_active ON blocked_keywords (is_active) WHERE is_active = true;

ALTER TABLE blocked_keywords ENABLE ROW LEVEL SECURITY;
