-- ==========================================
-- Migration 001: Extensions & All Enums
-- ==========================================
-- Must run first — all other migrations depend on these types.
-- ==========================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";       -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "postgis";        -- geography columns, ST_DWithin, etc.
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- fuzzy text search (product/provider search)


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
