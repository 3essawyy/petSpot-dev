# PetSpot — Full Module Breakdown

---

## Module 1 — Pet Profiles

### Purpose
The identity layer of the entire app. Every piece of functionality — matchmaking, marketplace recommendations, health records, feed content — is anchored to a pet profile. This module must be rich, flexible, and extensible across all pet species.

### Core Features
- **Pet creation wizard** — guided onboarding: species → breed → name → age → photos → personality. One pet profile per owner account, but owners can have multiple pets.
- **Photo & media gallery** — profile photo, multiple gallery images, short intro video clip.
- **Breed database** — searchable breed selector with auto-fill of breed-specific defaults (average size, lifespan, common traits). Supports mixed breeds with percentage split.
- **Personality tags** — curated tag set: Playful, Shy, Aggressive, Kid-friendly, Good with other animals, Trained, etc. Used heavily by the Matchmaking module.
- **Bio / free text** — short owner-written description.
- **Verification badges** — vaccinated, vet-verified, licensed breeder, microchipped.
- **Activity status** — Active, Looking for playmates, Available for breeding, Retired, Passed away (memorial mode).
- **Owner link** — pet profile links back to owner profile. Owner profile shows all their pets.
- **QR code** — each pet gets a scannable QR code linking to their profile. Physical use case: attach to collar tag.
- **Privacy controls** — public, friends only, or private per profile.

### Data Model
```
Pet {
  id, owner_id, name, species, breed[], age, gender, weight,
  neutered (bool), photos[], bio, personality_tags[],
  activity_status, verification_badges[], is_deceased,
  created_at, updated_at
}

Owner {
  id, display_name, avatar, bio, location_city, pets[],
  joined_at, verified (bool)
}
```

### Technical Notes
- Breed database should be seeded from a public registry (e.g., FCI, AKC) and kept separately as a reference table.
- Profile photos need compression and CDN delivery (Cloudinary or S3 + CloudFront).
- Memorial mode softly deletes the pet, preserving posts and memories rather than hard deleting.

---

## Module 2 — Matchmaking

### Purpose
The flagship differentiator of the app. Connects pets and owners for playdates, socialization, or breeding — all based on compatibility signals, location, and owner preferences.

### Core Features

**Discovery:**
- **Map view** — nearby pets shown on a map with profile pins, filterable by species and match type.
- **Card swipe view** — Tinder-style swipe deck. Right = interested, Left = pass.
- **Filter panel** — species, breed, age range, size, temperament tags, distance radius, match type (playdate / breeding).
- **Compatibility score** — calculated from shared personality tags, matched temperaments, and breed compatibility rules.

**Matching:**
- Mutual like = match created. Both owners notified.
- Match opens a chat thread (triggers Messaging Module).
- Unmatching supported at any time.

**Breeding Mode (separate, opt-in):**
- Requires verified vaccination status and optionally a vet-verified health certificate.
- Shows pedigree info if provided.
- Stud / dam listings with availability calendar.
- Structured inquiry form before chat is opened (prevents spam).
- Breeder verification badge required for listing.

**Playdate Scheduling:**
- After matching, owners can propose a playdate with date, time, and suggested location (pulls from a local pet-friendly venues list).
- In-app RSVP. Reminder notifications sent 1 hour before.
- Post-playdate rating prompt for both parties.

**Safety Layer:**
- Owners can report a profile (fed into Admin Module).
- Block list per owner.
- "Safe meetup spots" suggested — public parks, dog-friendly cafés.

### Data Model
```
Match {
  id, pet_a_id, pet_b_id, match_type (playdate | breeding),
  status (pending | matched | unmatched), created_at
}

Swipe {
  id, swiper_pet_id, swiped_pet_id, direction, timestamp
}

Playdate {
  id, match_id, proposed_by, date_time, location,
  status (proposed | confirmed | completed | cancelled),
  rating_a, rating_b
}

BreedingInquiry {
  id, match_id, message, health_cert_url,
  status (pending | accepted | declined)
}
```

### Technical Notes
- Proximity queries need PostGIS (PostgreSQL) or a geo-index in MongoDB.
- Compatibility score computed at query time or cached per pet pair using a background job.
- Breeding mode gated behind a feature flag, toggleable per region (some countries have strict animal breeding laws).

---

## Module 3 — Marketplace

### Purpose
Primary revenue module. An in-app shop for pet products — food, accessories, clothes, toys, and more — personalized by the buyer's pet profiles.

### Core Features

**Catalog:**
- Categories: Food & Treats, Accessories, Clothing, Toys, Health & Grooming, Beds & Housing, Training.
- Sub-categories per species (dog food vs. cat food vs. bird feed, etc.).
- Product cards: image gallery, description, size/variant selector, stock status, price.
- Personalized "For Your Pets" section — surfaces products matching species, breed, and age of the user's linked pets.

**Listings:**
- **Brand/vendor listings** — B2C storefront for businesses.
- **Owner-to-owner resale** — C2C listings for secondhand items (like a pet-specific Facebook Marketplace).
- Vendor profiles with ratings, response time, and verified badge.

**Search & Discovery:**
- Full-text search with filters: price range, species, category, brand, rating, distance (for local pickup).
- Trending products feed.
- "Bought by pets like yours" recommendation engine.

**Cart & Checkout:**
- Multi-vendor cart (items from multiple sellers in one checkout).
- Saved addresses (delivery to home or local vet/groomer integration).
- Payment methods: card, mobile wallets, cash on delivery (important for Egyptian market).
- Order tracking with status updates.

**Subscriptions:**
- Recurring food/treat orders on weekly/monthly cadence.
- Subscriber discount tier.

**Reviews:**
- Product reviews tied to verified purchase.
- Photo reviews supported.
- Seller ratings separate from product ratings.

### Data Model
```
Product {
  id, seller_id, title, description, category, species_tags[],
  price, variants[], stock_qty, images[], rating_avg,
  is_secondhand (bool), created_at
}

Order {
  id, buyer_id, items[], total_price, delivery_address,
  payment_method, status (pending | paid | shipped | delivered | returned),
  created_at
}

Subscription {
  id, buyer_id, product_id, frequency, next_delivery_date,
  is_active
}
```

### Technical Notes
- Payment gateway must support local options — in Egypt context: Fawry, Paymob, or Stripe.
- Inventory management needed for vendor-side dashboard (separate vendor portal or in-app).
- Recommendation engine can start simple (rule-based by pet profile) and evolve to collaborative filtering.

---

## Module 4 — Services & Booking

### Purpose
Connect pet owners with service providers: vets, groomers, trainers, pet sitters, dog walkers, and pet photographers. Acts as a local services directory with in-app booking.

### Core Features

**Provider Discovery:**
- Map-based and list-based views.
- Service type filter: Veterinary, Grooming, Training, Sitting, Walking, Photography.
- Search by name, location, species handled, price range, rating.
- Provider profile: photos, bio, services offered, pricing, certifications, reviews, availability snapshot.

**Booking Flow:**
- Select service type → pick date/time from provider's availability calendar → fill in pet details → confirm & pay.
- Supports single bookings and recurring bookings (e.g., weekly grooming).
- Booking confirmation sent via in-app notification + email.
- Pre-appointment notes field (owner can leave special instructions).

**Availability Management (Provider Side):**
- Provider sets working hours, holidays, and per-slot capacity.
- Buffers between appointments configurable.
- Block-out dates.

**In-App Payments:**
- Pay at booking (prepaid) or pay at service (invoice model).
- Cancellation and refund policy set per provider.
- Platform takes a commission per booking (core revenue stream).

**Reviews & Ratings:**
- Post-service review prompt for owner.
- Provider can respond to reviews.
- Rating visible on profile and affects search ranking.

**Pet Sitting / Walking Specifics:**
- Live GPS tracking during walks (provider shares location).
- Photo/update reports sent mid-service to owner.
- Check-in / check-out timestamps.

**Emergency Vet Feature:**
- Dedicated "Emergency" tab showing nearest open vets with real-time availability flag.
- One-tap call button to the clinic.

### Data Model
```
ServiceProvider {
  id, user_id, business_name, service_types[], species_handled[],
  location, bio, certifications[], photos[], rating_avg,
  is_verified, created_at
}

ServiceListing {
  id, provider_id, service_type, price, duration_minutes,
  species_tags[], description
}

Booking {
  id, owner_id, provider_id, service_listing_id, pet_id,
  datetime, status (pending | confirmed | in_progress | completed | cancelled),
  notes, payment_status, created_at
}

ProviderAvailability {
  id, provider_id, date, slots[] (time, is_booked)
}
```

### Technical Notes
- Calendar availability needs conflict detection — double booking prevention at the DB level with optimistic locking or row-level locks.
- GPS tracking for walks: WebSocket or MQTT stream from provider's mobile to owner's mobile.
- Provider onboarding needs document upload for certifications — stored in S3.

---

## Module 5 — Health & Records

### Purpose
A digital health passport for each pet. Tracks medical history, reminders, and provides basic health guidance. Builds long-term value and stickiness — owners don't want to lose this data.

### Core Features

**Health Log:**
- Vet visit entries: date, clinic name, vet name, reason for visit, diagnosis, treatment, attachments (prescriptions, test results as PDFs).
- Each entry linked to a pet profile.
- Export as PDF health summary (useful when changing vets or traveling).

**Vaccination Tracker:**
- Vaccination records with date administered, vaccine name, batch number, and expiry/booster due date.
- Automated reminders before vaccine expiry.
- Verified vaccination = unlocks badge on pet profile.

**Medication Manager:**
- Active medications list: drug name, dose, frequency, start/end date.
- Daily reminder notifications for medication.
- Mark dose as given / missed.

**Weight & Growth Tracker:**
- Periodic weight log with chart visualization.
- Age-adjusted growth percentile for breed (e.g., "your puppy is in the 70th percentile for weight at 4 months").

**Parasite Control Log:**
- Flea, tick, and worm treatment records with next-due reminders.

**Allergy & Condition Register:**
- Known allergies and chronic conditions stored permanently on the profile.
- Visible to vets if the owner grants access.

**Symptom Checker:**
- Decision-tree based: "What is your pet experiencing?" → guided questions → possible causes → recommended action (home care / vet visit / emergency).
- Not a diagnosis tool — explicitly surfaces a disclaimer.
- Links to "Book a Vet" if severity is high.

**Vet Access Sharing:**
- Owner can generate a temporary access link/code to share their pet's full health record with a vet.
- Access expires after set duration.

### Data Model
```
VetVisit {
  id, pet_id, date, clinic, vet_name, reason,
  diagnosis, treatment, attachments[], created_at
}

Vaccination {
  id, pet_id, vaccine_name, date_given, batch_number,
  next_due_date, verified (bool)
}

Medication {
  id, pet_id, drug_name, dose, frequency,
  start_date, end_date, is_active
}

WeightEntry {
  id, pet_id, weight_kg, date
}

HealthCondition {
  id, pet_id, condition_type (allergy | chronic | other),
  description, diagnosed_date
}
```

### Technical Notes
- PDF export via a server-side renderer (Puppeteer or WeasyPrint).
- Reminder notifications: scheduled jobs (cron/queue) that fire push notifications through FCM/APNs.
- Symptom checker logic stored as a decision tree (JSON config) so it can be updated without a code deploy.
- HIPAA/health data compliance considerations — encrypt health records at rest.

---

## Module 6 — Social Feed

### Purpose
The engagement and retention engine. A content feed of pet photos, videos, stories, and community posts. Keeps users opening the app daily even when they have no booking or purchase intent.

### Core Features

**Feed:**
- Personalized "For You" feed: content from followed accounts + algorithmic recommendations based on species, breed, and interaction history.
- "Following" feed: chronological posts from accounts the user follows.
- Content types: photos, short videos (up to 60s), carousels, text posts.

**Post Creation:**
- In-app camera with pet-specific filters and stickers.
- Caption with pet tagging and location tagging.
- Cross-post to pet profile directly.

**Stories:**
- 24-hour disappearing stories, viewable as a horizontal strip at the top of the feed.
- Story reactions (emoji only, keeps it lightweight).

**Communities:**
- Species-specific and breed-specific groups (e.g., "Golden Retriever Owners Cairo").
- Topic communities: Senior Pets, Rescue & Adoption, Raw Feeding, Pet Travel, etc.
- Community posts, pinned announcements, member count.
- Moderated by both community admins and platform admeration.

**Challenges & Events:**
- Themed weekly challenges: "Best Halloween costume", "Funniest face Friday".
- Submission gallery + community voting.
- Winners get a featured badge or marketplace discount voucher.
- Local events calendar: pet fairs, adoption drives, training workshops.

**Interactions:**
- Like (paw icon), Comment, Share, Save to collection.
- Reactions set: 🐾❤️😂😮 (pet-themed emoji set).
- Comment threading (one level deep).
- Mention (@handle) and hashtag support.

**Trending & Explore:**
- Trending hashtags.
- Explore page: trending posts, featured pets, trending breeds, nearby posts.

### Data Model
```
Post {
  id, author_id, pet_id, content_type (photo | video | carousel | text),
  media_urls[], caption, location, hashtags[],
  like_count, comment_count, created_at
}

Story {
  id, author_id, media_url, expires_at, view_count
}

Comment {
  id, post_id, author_id, text, parent_comment_id, created_at
}

Community {
  id, name, species_tag, description, member_count,
  admin_ids[], is_private, created_at
}

CommunityPost {
  id, community_id, author_id, content, media_urls[],
  is_pinned, created_at
}
```

### Technical Notes
- Feed algorithm: start with a simple ranked feed (recency + follow graph + engagement rate), evolve with ML.
- Video encoding pipeline: upload raw → transcode to multiple resolutions via FFmpeg worker → serve via CDN.
- Fan-out on write vs. fan-out on read for feed — fan-out on read is simpler to start.
- Push notifications for likes/comments need batching to avoid spam (e.g., "5 people liked your post").

---

## Module 7 — Lost & Found

### Purpose
A community-powered geo-alert system for missing pets. High emotional value feature that drives community goodwill and local engagement.

### Core Features

**Report Missing Pet:**
- Owner triggers "My pet is missing" from their pet profile.
- Last known location (map pin), disappearance date/time, additional context notes.
- Automatically pulls pet's existing photos and description from profile.
- Generates a shareable missing poster (auto-formatted image with pet photo + details).

**Alert Broadcast:**
- Push notification sent to all app users within a configurable radius (default 5km).
- Alert visible on map for nearby users.
- Social Feed integration — missing pet post shared to the owner's followers automatically.

**Report a Sighting:**
- Any user can tap "I saw this pet" on a missing report.
- Sighting includes: photo (optional), map pin, timestamp, description.
- Owner notified immediately of each sighting.

**Found Pet Listings:**
- Separate flow for when someone finds a stray: post a "Found" listing with photo, location, current holding situation.
- App tries to match found pet against active missing reports using breed/color/location proximity.
- Auto-suggested matches shown to the finder.

**Resolution:**
- Owner marks pet as found (triggers celebration notification to all who engaged with the alert).
- Report archived but searchable.

**Bulletin Board:**
- List view of all active missing and found reports in the user's region.
- Filterable by species, date, distance.

### Data Model
```
MissingReport {
  id, pet_id, owner_id, last_seen_location (lat/lng),
  last_seen_at, description, status (active | found | archived),
  alert_radius_km, created_at
}

Sighting {
  id, report_id, reporter_id, location (lat/lng),
  photo_url, description, timestamp
}

FoundReport {
  id, finder_id, species, description, photo_url,
  location (lat/lng), holding_situation,
  matched_report_id (nullable), status (open | claimed)
}
```

### Technical Notes
- Geo broadcast using PostGIS radius query to fetch user tokens within radius, then bulk push via FCM.
- Auto-match between found and missing: score based on species match, breed tag similarity, color tags, and location distance.
- Missing poster generation: server-side image composition (Canvas API or Sharp) with pet photo + template overlay.

---

## Module 8 — Messaging

### Purpose
In-app real-time communication between owners. Serves as the bridge for matches, service bookings, and marketplace transactions — keeping all conversations inside the platform.

### Core Features

**Chat Threads:**
- One-to-one messaging between owners.
- Thread is created automatically on: a mutual match (Matchmaking), a booking confirmation (Services), a marketplace purchase or inquiry (Marketplace).
- Thread shows context card at top ("You matched with Fluffy 🐾" / "Order #1234 — Booking with Dr. Ahmed").

**Message Types:**
- Text
- Images / videos
- Voice notes
- Location pin
- Playdate proposal card (structured card with date/time/location — integrates with Matchmaking Module)
- Product/booking link share (inline card with thumbnail)

**Conversation Management:**
- Unread badge count on inbox icon.
- Mute conversation, pin conversation, archive conversation.
- Search within conversation.
- Message read receipts (single tick = delivered, double tick = read).

**Group Chats:**
- For community event coordination or multi-owner playdates.
- Up to 50 members.
- Group admin controls: add/remove members, change group name/photo.

**Notifications:**
- Push notification for every new message (respects mute settings).
- In-app notification badge.

**Safety:**
- Report conversation (feeds Admin Module).
- Block user — existing thread archived, future messages blocked.
- No contact outside the app encouraged; phone numbers/external links in messages flagged.

### Data Model
```
Thread {
  id, participants[], type (direct | group), context_type
  (match | booking | marketplace | general), context_id,
  last_message_at, is_archived
}

Message {
  id, thread_id, sender_id, type (text | image | voice |
  location | card), content, read_by[], created_at
}

GroupThread {
  id, name, photo_url, admin_ids[], member_ids[],
  created_at
}
```

### Technical Notes
- Real-time delivery: WebSockets (Socket.io or native WS) with fallback to long polling.
- Message persistence: store all messages in DB; client fetches history on open, then subscribes to real-time stream.
- Voice notes: record on device, upload to S3, send URL in message.
- Offline messages: queued and delivered when recipient reconnects.
- End-to-end encryption optional but adds complexity — at minimum, encrypt at rest.

---

#### Module 9a & 9b — Auth & Users

### Purpose
Provides identity verification, account security, and user profile management. This was originally a single module but has been split to enforce the Single Responsibility Principle:
- **Module 9a (Auth)** handles identity, authentication, tokens, and security.
- **Module 9b (Users)** handles the human owner's profile metadata and preferences.

### Core Features (Auth - 9a)

**Registration:**
- Email + password signup.
- Social login: Google, Apple, Facebook.
- Phone number registration (SMS OTP) — important for markets where phone > email.
- Account type selection at signup: Pet Owner, Service Provider, Vendor.

**Login & Session:**
- JWT-based auth with refresh token rotation.
- Remember device option.
- Session management: view active sessions, log out from specific devices.

**Account Verification:**
- Email verification (required before accessing key features).
- Phone verification (required for Service Providers).
- ID verification for breeders and vendors (document upload → manual or automated review).

**Security:**
- Two-factor authentication (TOTP or SMS).
- Login anomaly detection (new device/location → alert email).
- Rate limiting on login attempts.
- Password strength enforcement.

### Core Features (Users - 9b)

**Profile Management:**
- Edit display name, avatar, bio, city.
- Change email / phone / password flows with re-verification.
- Linked social accounts management.

**Roles & Permissions:**
- Role: Owner, Service Provider, Vendor, Moderator, Admin.
- Permissions scoped per role (e.g., only Vendors can create product listings).
- A single user account can hold multiple roles.

**Privacy & Settings:**
- Notification preferences (granular per module — can disable social notifications but keep booking alerts).
- Location sharing settings.
- Account visibility (public / private).
- Data export (download all your data — GDPR compliance).
- Account deletion flow (soft delete with 30-day recovery window).

### Data Model
```
User {
  id, email, phone, password_hash, display_name, avatar_url,
  roles[], account_type, is_verified, is_active,
  auth_provider (email | google | apple | facebook),
  created_at, last_login_at
}

Session {
  id, user_id, device_info, ip_address, refresh_token,
  created_at, expires_at
}

VerificationRequest {
  id, user_id, type (email | phone | id_document),
  status (pending | approved | rejected), document_url,
  reviewed_by, reviewed_at
}
```

### Technical Notes
- Use a proven auth library/service (Auth0, Supabase Auth, or Firebase Auth) rather than building from scratch for speed and security.
- JWT expiry: short-lived access token (15 min) + long-lived refresh token (30 days).
- Social login tokens must be verified server-side, not trusted from client.
- GDPR/PDPL (Egyptian Personal Data Protection Law) compliance: data export and deletion are legal requirements.

---

## Module 10 — Admin & Trust & Safety

### Purpose
The operational backbone. Keeps the platform safe, handles abuse, manages vendors/providers, and gives the team visibility and control over the app.

### Core Features

**Admin Dashboard:**
- User metrics: DAU, MAU, new signups, churn.
- Content metrics: posts per day, matches per day, bookings per day, GMV.
- Map view of active users and reports.
- System health: API error rates, notification delivery rate, payment success rate.

**Content Moderation:**
- Report queue: all user-submitted reports (posts, profiles, messages) with priority scoring.
- Moderator review interface: view flagged content, take action (warn / remove / ban), add moderation note.
- Automated pre-filtering: image content scanning (via AWS Rekognition or Google Vision) for explicit/violent content before it goes live.
- Keyword filter for chat messages (configurable blocklist).
- Appeal flow: banned users can submit an appeal; moderator reviews.

**User Management:**
- Search users by email, phone, name, or ID.
- View full user profile, activity history, linked pets, transactions.
- Actions: warn, temporary suspend, permanent ban, force password reset.
- Impersonation mode (read-only) for support team to see what a user sees.

**Vendor & Provider Verification:**
- Queue of submitted verification requests.
- Review uploaded documents (business license, vet certificate, etc.).
- Approve / reject with feedback message.
- Verified badge management.

**Breeder Verification:**
- Stricter sub-flow: requires proof of kennel license, health testing results for breeding animals.
- Manual review mandatory.

**Fraud Detection:**
- Duplicate account detection (same device, same phone number).
- Suspicious marketplace activity flags (abnormal order volume, high refund rate).
- Payment fraud alerts from gateway webhook events.

**Policy Management:**
- In-app configurable: blocked keyword lists, geo-restricted features, feature flags per region.
- Push notification broadcaster: send system-wide announcements to all or segmented users.

**Audit Log:**
- All admin actions logged with timestamp, actor, and target (immutable).

### Data Model
```
Report {
  id, reporter_id, target_type (user | post | message | listing),
  target_id, reason, description, status (pending | reviewed | dismissed),
  action_taken, reviewed_by, created_at
}

ModerationAction {
  id, moderator_id, target_user_id, action_type
  (warn | suspend | ban | content_remove), reason,
  duration (nullable), created_at
}

AuditLog {
  id, actor_id, action, target_type, target_id,
  metadata (JSON), timestamp
}

FeatureFlag {
  id, key, is_enabled, enabled_for_roles[],
  enabled_for_regions[], updated_at
}
```

### Technical Notes
- Admin panel should be a separate web app (not inside the consumer app) with its own auth and IP allowlisting.
- Content moderation at scale requires a hybrid approach: ML pre-filter (cheap, fast) + human review queue (accurate, slow). Start with human-only and add ML when volume justifies it.
- Audit log must be append-only — use an insert-only table or a dedicated audit service.
- Feature flags enable safe rollouts: use a library like Unleash or LaunchDarkly, or a simple DB-backed custom implementation.

---

## Cross-Module Architecture Notes

| Concern | Recommendation |
|---|---|
| **Backend** | REST API (simple, well-understood) with WebSockets for real-time (messaging, tracking) |
| **Database** | PostgreSQL primary (relational data + PostGIS for geo queries) |
| **Media storage** | S3-compatible (AWS S3 or Cloudflare R2) + CDN for delivery |
| **Push notifications** | Firebase Cloud Messaging (cross-platform) |
| **Search** | Elasticsearch or Typesense for product/provider search |
| **Queue / Jobs** | Redis + BullMQ for background jobs (reminders, notifications, image processing) |
| **Mobile** | React Native (single codebase for iOS + Android) |
| **Admin panel** | Next.js or React + a component library (e.g., shadcn/ui or Ant Design) |
