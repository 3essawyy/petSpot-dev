# PetSpot — Hybrid Architecture Plan

> **Status**: Exploratory / Pre-Launch  
> **Target Market**: Egypt (Cairo primary, nationwide expansion)  
> **Last Updated**: June 2026

---

## Executive Summary

PetSpot is a media-heavy, location-aware pet social platform with 10 modules spanning social feeds, matchmaking, marketplace, services, health records, and real-time messaging. This architecture plan addresses the core challenge: **building a performant, cost-sustainable app for the Egyptian market using cloud infrastructure that doesn't have a local presence.**

The solution is a **hybrid architecture** that splits responsibilities across Supabase (database + auth), AWS S3 (media storage), and CloudFront (CDN with a Cairo edge node) — keeping latency low and egress costs predictable.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                │
│                    React Native (iOS + Android)                     │
│                                                                     │
│  ┌─────────────┐  ┌──────────────────┐  ┌────────────────────────┐ │
│  │ Supabase JS │  │ CloudFront URLs  │  │ FCM Push SDK           │ │
│  │ Client SDK  │  │ (media assets)   │  │ (notifications)        │ │
│  └──────┬──────┘  └────────┬─────────┘  └───────────┬────────────┘ │
└─────────┼──────────────────┼────────────────────────┼──────────────┘
          │                  │                        │
          ▼                  ▼                        ▼
┌──────────────────┐ ┌──────────────────┐  ┌──────────────────┐
│   SUPABASE       │ │   AWS CLOUDFRONT │  │   FIREBASE       │
│   (Frankfurt)    │ │   (Cairo Edge)   │  │   FCM            │
│                  │ │                  │  │                  │
│  • Auth (JWT)    │ │  • Pet photos    │  │  • Push notifs   │
│  • PostgreSQL    │ │  • Videos        │  │  • Missing alerts│
│  • PostGIS       │ │  • Voice notes   │  │  • Reminders     │
│  • Realtime WS   │ │  • Documents     │  │  • Order updates │
│  • Edge Funcs    │ │  • Story media   │  │                  │
│  • Storage (text)│ │  • QR codes      │  │                  │
└──────────────────┘ └────────┬─────────┘  └──────────────────┘
                              │
                     ┌────────┴─────────┐
                     │   AWS S3         │
                     │   (eu-central-1) │
                     │                  │
                     │  Origin bucket   │
                     │  for all media   │
                     └──────────────────┘
```

---

## Backend Architecture — NestJS + Domain-Driven Structure

The backend is built with **NestJS** — a structured, opinionated Node.js framework that enforces MVC and dependency injection out of the box. Each feature domain is a self-contained **NestJS Module**, which groups the controller, service, and DTOs together. NestJS's module system eliminates the anti-patterns from Pulsify (no flat folder dumps, no manual wiring, no forgotten middleware).

### Project Structure

```
petspot-backend/
├── src/
│   ├── config/
│   │   ├── supabase.ts            # Supabase client initialization
│   │   ├── s3.ts                  # AWS S3 client config
│   │   ├── cloudfront.ts          # CloudFront URL signer
│   │   ├── firebase.ts            # FCM admin SDK init
│   │   └── env.ts                 # Environment variable validation (zod)
│   │
│   ├── common/                    # Shared cross-cutting concerns — not a dumping ground
│   ├── auth/                      # Module 9a — pure authentication (identity & tokens)
│   │   ├── auth.module.ts               # Wires controller + service, declares providers
│   │   ├── auth.controller.ts           # @Controller('auth') — 9 auth-only endpoints
│   │   ├── auth.service.ts              # @Injectable() — authentication business logic only
│   │   ├── dto/                         # Zod schemas for auth flows
│   │   │   ├── signup.dto.ts
│   │   │   ├── login.dto.ts
│   │   │   ├── refresh-token.dto.ts
│   │   │   ├── password.dto.ts
│   │   │   ├── phone-otp.dto.ts
│   │   │   ├── verify-email.dto.ts
│   │   │   └── misc.dto.ts              # LogoutSchema only
│   │   └── swagger/                     # Swagger/OpenAPI doc classes (auth flows)
│   │       ├── auth.swagger.dto.ts
│   │       └── auth.swagger.schemas.ts
│   │
│   ├── users/                     # Module 9b — user profile management
│   │   ├── users.module.ts              # Wires controller + service
│   │   ├── users.controller.ts          # @Controller('users') — 6 profile endpoints
│   │   ├── users.service.ts             # @Injectable() — profile CRUD business logic
│   │   ├── dto/                         # Zod schemas for profile operations
│   │   │   ├── update-profile.dto.ts
│   │   │   └── user-misc.dto.ts         # AvatarUpload, DeleteAccount, DeviceToken schemas
│   │   └── swagger/                     # Swagger/OpenAPI doc classes (profile operations)
│   │       ├── users.swagger.dto.ts
│   │       └── users.swagger.schemas.ts
│   │
│   ├── common/                    # Shared cross-cutting concerns — not a dumping ground
│   │   ├── guards/
│   │   │   ├── auth.guard.ts            # JWT verification via Supabase (replaces auth middleware)
│   │   │   └── roles.guard.ts           # Role-based access control guard
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts # Global error → envelope response (replaces errorHandler)
│   │   ├── interceptors/
│   │   │   └── response.interceptor.ts  # Wraps all responses in { status, data } envelope
│   │   ├── decorators/
│   │   │   ├── roles.decorator.ts       # @Roles('admin', 'moderator') custom decorator
│   │   │   └── current-user.decorator.ts # @CurrentUser() param decorator
│   │   ├── pipes/
│   │   │   └── zod-validation.pipe.ts   # Zod-based validation pipe (used on controller params)
│   │   ├── types/
│   │   │   ├── envelope.types.ts        # ApiResponse<T>, ApiError types
│   │   │   └── pagination.types.ts      # PaginatedResult<T>
│   │   └── utils/
│   │       ├── upload.util.ts            # S3 presigned URL generation (UUID naming)
│   │       ├── pagination.util.ts        # Cursor-based pagination helpers
│   │       └── geo.util.ts              # PostGIS query builders
│   │
│   ├── pets/                      # Module 1
│   │   ├── pets.module.ts
│   │   ├── pets.controller.ts
│   │   ├── pets.service.ts
│   │   ├── breeds.service.ts            # Sub-domain: breed reference data
│   │   └── dto/
│   │       ├── create-pet.dto.ts
│   │       └── update-pet.dto.ts
│   │
│   ├── matchmaking/               # Module 2
│   │   ├── matchmaking.module.ts
│   │   ├── matchmaking.controller.ts
│   │   ├── matchmaking.service.ts
│   │   ├── swipes.service.ts
│   │   ├── playdates.service.ts
│   │   ├── compatibility.service.ts     # Score computation logic
│   │   └── dto/
│   │
│   ├── marketplace/               # Module 3
│   │   ├── marketplace.module.ts
│   │   ├── marketplace.controller.ts
│   │   ├── products.service.ts
│   │   ├── orders.service.ts
│   │   └── dto/
│   │
│   ├── services/                  # Module 4
│   │   ├── services.module.ts
│   │   ├── services.controller.ts
│   │   ├── providers.service.ts
│   │   ├── bookings.service.ts
│   │   ├── walkTracking.service.ts
│   │   └── dto/
│   │
│   ├── health/                    # Module 5
│   │   ├── health.module.ts
│   │   ├── health.controller.ts
│   │   ├── health.service.ts
│   │   ├── vaccinations.service.ts
│   │   ├── medications.service.ts
│   │   └── dto/
│   │
│   ├── social/                    # Module 6
│   │   ├── social.module.ts
│   │   ├── social.controller.ts
│   │   ├── posts.service.ts
│   │   ├── stories.service.ts
│   │   ├── comments.service.ts
│   │   ├── communities.service.ts
│   │   └── dto/
│   │
│   ├── lost-and-found/            # Module 7
│   │   ├── lost-and-found.module.ts
│   │   ├── lost-and-found.controller.ts
│   │   ├── lost-and-found.service.ts
│   │   └── dto/
│   │
│   ├── messaging/                 # Module 8
│   │   ├── messaging.module.ts
│   │   ├── messaging.controller.ts
│   │   ├── messaging.service.ts
│   │   ├── messaging.gateway.ts         # WebSocket gateway (Supabase Realtime bridge)
│   │   └── dto/
│   │
│   ├── notifications/             # Cross-module
│   │   ├── notifications.module.ts
│   │   ├── notifications.controller.ts
│   │   ├── notifications.service.ts
│   │   ├── push.service.ts              # FCM integration
│   │   └── dto/
│   │
│   ├── admin/                     # Module 10
│   │   ├── admin.module.ts
│   │   ├── admin.controller.ts
│   │   ├── moderation.service.ts
│   │   ├── reports.service.ts
│   │   └── dto/
│   │
│   ├── jobs/                      # Background jobs (BullMQ / Supabase Edge Functions)
│   │   ├── vaccineReminder.job.ts
│   │   ├── medicationReminder.job.ts
│   │   ├── storyCleanup.job.ts
│   │   ├── suspensionExpiry.job.ts
│   │   ├── playdateReminder.job.ts
│   │   ├── subscriptionOrders.job.ts
│   │   ├── compatibilityRefresh.job.ts
│   │   └── trendingHashtags.job.ts
│   │
│   ├── app.module.ts              # Root NestJS module — imports all feature modules
│   └── main.ts                    # Bootstrap: NestJS factory + graceful shutdown
│
├── supabase/
│   ├── migrations/                # SQL migration files (schema changes)
│   ├── functions/                 # Supabase Edge Functions (Deno)
│   │   ├── presign-upload/
│   │   ├── missing-pet-alert/
│   │   ├── generate-poster/
│   │   └── transcode-video/
│   └── seed.sql                   # Breed database seed, feature flags, test data
│
├── tests/
│   ├── unit/                      # Service-level tests (mocked Supabase)
│   ├── integration/               # API route tests (@nestjs/testing + supertest)
│   └── fixtures/                  # Test data factories
│
├── docker-compose.yml             # Local dev: Supabase local, Redis, S3 mock
├── Dockerfile                     # Production container
├── .eslintrc.json                 # ESLint config (strict TypeScript rules)
├── tsconfig.json                  # TypeScript config
├── package.json
└── .env.example
```

### Auth vs. Users — Module Split (Decision Record)

> **Decision date**: June 2026
> **Status**: Implemented

Module 9 (originally "Auth & User Management") has been split into two separate NestJS modules following the **Single Responsibility Principle**:

| Module | Path prefix | Responsibility | Endpoints |
|---|---|---|---|
| `auth` (9a) | `POST /api/v1/auth/*` | Identity verification & token lifecycle | 9 |
| `users` (9b) | `GET/PATCH/DELETE /api/v1/users/*` | Human user profile CRUD | 6 |

**Auth module endpoints** (identity & tokens — mostly public):
- `POST /auth/signup` — register new account
- `POST /auth/login` — authenticate, receive tokens
- `POST /auth/refresh` — rotate access/refresh tokens
- `POST /auth/logout` — destroy session(s)
- `POST /auth/forgot-password` — send reset email
- `POST /auth/reset-password` — apply new password
- `POST /auth/verify-email` — confirm email OTP
- `POST /auth/phone/send-otp` — send SMS code
- `POST /auth/phone/verify-otp` — verify SMS code *(updates profile as a side-effect)*

**Users module endpoints** (profile management — all authenticated):
- `GET /users/me` — fetch own profile
- `PATCH /users/me` — update display_name, bio, location, preferences
- `POST /users/me/avatar` — get pre-signed upload URL for avatar image
- `POST /users/me/device-token` — register FCM push token
- `DELETE /users/me/device-token` — remove FCM push token
- `DELETE /users/me/account` — soft-delete account (30-day recovery window)

**Design rule**: Both modules read/write the same `profiles` table. Auth owns the `signup()` flow which creates the profile row as a side-effect of registration. Users owns all post-signup profile operations.

---

### NestJS Request Lifecycle — How a Request Travels


```
  HTTP Request
       │
       ▼
  ┌──────────────────────────────────────────────────────────┐
  │  GUARDS (run before handler)                             │
  │  AuthGuard (JWT via Supabase) → RolesGuard (RBAC)        │
  └──────────────────────┬───────────────────────────────────┘
                         │
                         ▼
  ┌──────────────────────────────────────────────────────────┐
  │  PIPES (transform & validate input)                      │
  │  ZodValidationPipe validates DTO body/query/params       │
  └──────────────────────┬───────────────────────────────────┘
                         │
                         ▼
  ┌────────────────────────────────────┐
  │  CONTROLLER (e.g., PetsController) │
  │  @Controller('pets')               │
  │                                    │
  │  • Receives already-validated DTO  │
  │  • Calls service method            │
  │  • Returns plain object (interceptor wraps it) │
  └───────────────┬────────────────────┘
                  │
                  ▼
  ┌────────────────────────────────────┐
  │  SERVICE (e.g., PetsService)       │
  │  @Injectable()                     │
  │                                    │
  │  • All business logic lives here   │
  │  • Calls Supabase client for DB    │
  │  • Calls S3 utils for media        │
  │  • Throws HttpException on failure │
  └───────────────┬────────────────────┘
                  │
                  ▼
  ┌────────────────────────────────────┐
  │  MODEL (Supabase PostgreSQL + RLS) │
  │                                    │
  │  • Schema defined in SQL migrations│
  │  • RLS policies = Model-layer ACL  │
  │  • Triggers = Model-layer side     │
  │    effects (counters, timestamps)  │
  └────────────────────────────────────┘
                  │
                  ▼
  ┌──────────────────────────────────────────────────────────┐
  │  INTERCEPTORS (post-handler, wrap response)              │
  │  ResponseInterceptor → { status: 'success', data: ... }  │
  └──────────────────────────────────────────────────────────┘
                  │ (on error)
                  ▼
  ┌──────────────────────────────────────────────────────────┐
  │  EXCEPTION FILTER (global error handler)                 │
  │  HttpExceptionFilter → { status: 'error', code, message }│
  └──────────────────────────────────────────────────────────┘
```

### Key NestJS Architecture Rules

| Rule | NestJS Enforcement |
|---|---|
| Controllers never touch the database directly | DI — controllers only inject and call service methods |
| Services never touch `req` or `res` objects | Services are plain `@Injectable()` classes, no HTTP awareness |
| Validation happens before the controller | `ZodValidationPipe` / `ValidationPipe` at global or param level |
| Errors are never swallowed silently | Services throw `HttpException`; `HttpExceptionFilter` catches and wraps |
| No cross-module imports of services | Module `exports` / `imports` array enforces explicit dependency graph |
| Models are defined in SQL, not in code | Supabase migrations are the single source of truth for schema |
| All responses follow the envelope pattern | `ResponseInterceptor` wraps every 2xx response automatically |

---

## Layer Breakdown

### 1. The Brains — Supabase (Frankfurt, `eu-central-1`)

**What goes here:** All structured data, authentication, authorization, and server-side logic.

| Responsibility | Supabase Feature | Payload Size | Latency Impact |
|---|---|---|---|
| User auth (signup, login, OAuth) | Supabase Auth | ~1-5 KB | 50-80ms — imperceptible |
| Database queries (CRUD) | PostgreSQL | ~1-50 KB | 50-80ms — acceptable for CRUD |
| Geo-spatial queries | PostGIS extension | ~5-20 KB | 50-80ms — fine for user-initiated searches |
| Real-time messaging | Supabase Realtime (WebSocket) | ~0.5-2 KB/msg | ⚠️ 100-160ms round-trip — acceptable for chat |
| Background jobs (reminders, scoring) | Edge Functions (Deno) | N/A | Server-side only |
| Row-level security | RLS policies | N/A | DB-layer enforcement |

**Latency Reality Check:**
- Text CRUD operations (profiles, pets, orders, health records): **50-80ms** — totally fine.
- Real-time chat messages: **100-160ms** round-trip via WebSocket to Frankfurt — acceptable for messaging, users won't notice.
- GPS walk tracking (streaming every 2-3 seconds): **⚠️ Problematic** — see "Latency-Sensitive Features" section below.

**Cost Implications:**
- Supabase egress for text/JSON payloads is negligible (< $1/month for thousands of users).
- The Pro plan ($25/month) covers 8GB database, 250GB bandwidth, 500MB Edge Function invocations.
- PostgreSQL + PostGIS handles all geo-queries natively — no extra service needed.

---

### 2. The Muscle — AWS S3 (`eu-central-1`)

**What goes here:** All heavy binary assets. Never serve these directly to clients.

| Asset Type | Module | Est. Size per Item | Volume Driver |
|---|---|---|---|
| Pet profile photos | Pet Profiles | 200KB-2MB | Moderate — one-time uploads |
| Gallery images | Pet Profiles | 200KB-2MB | Moderate |
| Post media (photos/videos) | Social Feed | 500KB-50MB | **High** — daily uploads |
| Stories | Social Feed | 500KB-10MB | **High** — ephemeral but frequent |
| Voice notes | Messaging | 100KB-2MB | Moderate |
| Health documents (PDFs, X-rays) | Health Records | 500KB-10MB | Low |
| Missing pet posters | Lost & Found | 100KB-500KB | Low — auto-generated |
| Product images | Marketplace | 200KB-2MB | Moderate |
| Walk photos | Services | 200KB-2MB | Low-Moderate |

**Upload Flow:**
```
Client → Supabase Edge Function (generates presigned S3 URL)
       → Client uploads directly to S3 (bypasses Supabase)
       → S3 triggers Lambda (optional: resize/transcode)
       → CloudFront URL returned to client for display
```

**Cost Estimate:**
- S3 Standard storage: $0.023/GB/month
- 100GB of media = ~$2.30/month storage
- **PUT/GET requests** are the hidden cost — budget $5-15/month at moderate scale

---

### 3. The Shield — AWS CloudFront (Cairo Edge Node)

**Why this is critical:** Without a CDN, every image/video request from an Egyptian user travels to Frankfurt and back (~120-200ms + buffering). With CloudFront's Cairo POP, cached content is served in **~5-15ms**.

**Configuration:**

```
CloudFront Distribution
├── Origin: S3 bucket (eu-central-1)
├── Price Class: PriceClass_200 (includes Middle East + Africa edges)
├── Cache Policy:
│   ├── Default TTL: 86400 (24 hours)
│   ├── Max TTL: 31536000 (1 year) — media is immutable (content-addressed URLs)
│   └── Compress: Yes (Gzip + Brotli for images)
├── Behaviors:
│   ├── /media/*  → S3 origin, long cache
│   ├── /avatars/* → S3 origin, medium cache (profile photos can change)
│   └── /stories/* → S3 origin, short cache (24hr content)
└── Security:
    └── Origin Access Control (OAC) — S3 only accessible via CloudFront
```

**How it works:**
1. First Egyptian user requests `cdn.petspot.app/media/abc123.jpg`
2. CloudFront checks Cairo edge → cache MISS
3. CloudFront fetches from S3 Frankfurt → serves to user → caches in Cairo
4. Second Egyptian user requests same file → cache HIT → served from Cairo in ~5ms
5. **Zero international egress** for all subsequent requests

**Cost Estimate:**
- CloudFront to Middle East: $0.110/GB (cheaper than raw S3 egress at $0.09/GB + cross-region)
- First 10TB/month: most apps won't hit this
- **Critical insight**: With good cache hit ratios (>90%), your effective cost per GB served drops dramatically

---

### 4. The Client — React Native (Aggressive Caching)

**Client-side caching strategy** to minimize network requests:

```
React Native App
├── Image Cache (react-native-fast-image or expo-image)
│   ├── Memory cache: 100MB (hot images)
│   ├── Disk cache: 500MB (persistent)
│   └── Policy: LRU eviction
├── API Cache (React Query / TanStack Query)
│   ├── Stale-while-revalidate for feed data
│   ├── 5-min cache for profiles, breeds
│   └── Infinite cache for immutable data (order history)
├── Offline-first for Health Records
│   ├── SQLite local copy of pet health data
│   └── Sync on reconnect
└── Media Pre-fetching
    ├── Feed: prefetch next 5 posts' media
    └── Chat: lazy-load media on scroll
```

---

## Latency-Sensitive Features — Special Handling

### Real-Time Messaging (Module 8)

**Current plan:** Supabase Realtime (WebSocket to Frankfurt)
- Latency: ~100-160ms round-trip per message
- **Verdict:** ✅ Acceptable for chat. WhatsApp users in Egypt already deal with similar latencies to European servers.

**If latency becomes a problem at scale:** Migrate to a dedicated WebSocket service (Socket.io on a DigitalOcean/Hetzner node closer to Egypt, or AWS API Gateway WebSocket in Bahrain `me-south-1`).

### GPS Walk Tracking (Module 4)

**Problem:** Streaming GPS coordinates every 2-3 seconds through a Frankfurt WebSocket = ~100-160ms per point. This creates a visibly laggy map trail on the owner's screen.

**Options (ranked by complexity):**

| Option | Latency | Complexity | Cost |
|---|---|---|---|
| **A. Batch GPS points** — send every 10s instead of 2s | ~100ms but less frequent | Low | Free |
| **B. Client-side interpolation** — smooth the trail locally | Perceived <50ms | Low | Free |
| **C. MQTT broker on AWS Bahrain** (`me-south-1`) | ~20-30ms | Medium | ~$15/month |
| **D. Dedicated WebSocket relay in Bahrain** | ~20-30ms | High | ~$20/month |

**Recommendation:** Start with **A + B** (batch + interpolation). This is how Uber/Careem handle it — the actual GPS stream isn't real-time to the rider; it's smoothed client-side. Only invest in option C/D if user complaints justify it.

### Missing Pet Alert Broadcasts (Module 7)

**Problem:** When a pet goes missing, you need to push-notify all users within X km radius. This requires:
1. PostGIS query: `SELECT device_tokens FROM profiles WHERE ST_DWithin(location, report_location, radius)`
2. Bulk FCM push to potentially thousands of tokens

**Solution:** Supabase Edge Function (cron or webhook-triggered):
```
Missing report created
  → Database trigger fires
  → Edge Function invoked
  → PostGIS query finds nearby users (50-80ms, server-side)
  → Batch FCM push (FCM handles fan-out)
  → Total time: <2 seconds for thousands of notifications
```

This is NOT latency-sensitive from the reporter's perspective — the alert going out 2 seconds after filing is perfectly fine.

---

## Background Jobs Strategy

Supabase Edge Functions + pg_cron for scheduled tasks:

| Job | Schedule | Module | What It Does |
|---|---|---|---|
| Vaccine reminders | Daily 9:00 AM | Health | Query `vaccinations WHERE next_due_date BETWEEN now() AND now() + 7 days` → FCM push |
| Medication reminders | Every 30 min | Health | Query active medications → create dose records → FCM push |
| Story cleanup | Hourly | Social | `DELETE FROM stories WHERE expires_at < now()` |
| Expired suspension lift | Hourly | Admin | `UPDATE profiles SET is_suspended = false WHERE id IN (SELECT target_user_id FROM moderation_actions WHERE expires_at < now())` |
| Playdate reminders | Every 15 min | Matchmaking | Query playdates 1hr away → FCM push |
| Subscription orders | Daily 6:00 AM | Marketplace | Query `product_subscriptions WHERE next_delivery_date = today` → create orders |
| Compatibility score refresh | Nightly | Matchmaking | Recompute scores for active pets with profile changes |
| Trending hashtags | Every 30 min | Social | Aggregate hashtag counts from recent posts |

---

## Cost Projection (Egyptian Market)

### Monthly Infrastructure Cost at Scale Milestones

| Users | Supabase | S3 Storage | CloudFront | FCM | Total USD | Notes |
|---|---|---|---|---|---|---|
| **0-1K** (MVP) | $25 (Pro) | ~$2 | ~$5 | Free | **~$32** | Supabase Free tier covers 0-500 |
| **1K-10K** | $25 | ~$15 | ~$30 | Free | **~$70** | Still comfortable |
| **10K-50K** | $25-75 | ~$50 | ~$150 | Free | **~$275** | Need to start monetizing |
| **50K-100K** | $75-150 | ~$150 | ~$500 | Free | **~$800** | CloudFront becomes the big cost |
| **100K+** | Custom | ~$300+ | ~$1,000+ | Free | **~$1,500+** | Negotiate CloudFront committed pricing |

### The Currency Math

> [!WARNING]
> **The existential risk**: If your subscription costs 50 EGP/month (~$1 USD) and your per-user infrastructure cost at 100K users is ~$0.015/user/month, you have healthy margins. But if social feed engagement spikes and users stream 10+ videos/day, CloudFront egress could push per-user cost to $0.05-0.10/user/month. Monitor CloudFront cache hit ratio obsessively — it should be >90%.

### Cost Optimization Levers

1. **CloudFront cache hit ratio** — aim for >90%. Use content-addressed URLs (hash in filename = immutable = infinite cache).
2. **Image compression** — compress uploads server-side (Sharp in Edge Function). A 2MB photo → 200KB WebP = 10x egress savings.
3. **Video transcoding** — encode to H.265/AV1 at 720p max for mobile. Most pet videos don't need 4K.
4. **Lazy loading** — only load media in the viewport. Don't prefetch the entire feed.
5. **Story TTL** — expire and DELETE story media from S3 after 24hrs + 1hr grace period. Don't pay to store ephemeral content.

---

## Security & Compliance

### Data Protection (Egyptian PDPL + GDPR)

| Requirement | Implementation |
|---|---|
| Data at rest encryption | Supabase encrypts PostgreSQL at rest by default. S3 uses SSE-S3. |
| Data in transit | TLS 1.3 everywhere. Supabase, CloudFront, S3 all enforce HTTPS. |
| Data export (right to access) | Edge Function: query all user data across tables → generate JSON/PDF → email to user. |
| Account deletion (right to erasure) | Soft delete (30-day window) → hard delete cascade via `ON DELETE CASCADE` foreign keys. S3 media deleted by cleanup job. |
| Health data sensitivity | RLS policies restrict health records to pet owner only. Vet access via time-limited `health_access_links`. |
| Audit trail | `audit_logs` table is append-only. All admin actions logged immutably. |

### Authentication Security

| Feature | Implementation |
|---|---|
| Auth provider | Supabase Auth (handles JWT, OAuth, OTP natively) |
| JWT lifetime | 1 hour access token, 30-day refresh token (Supabase defaults) |
| Social login | Google, Apple, Facebook — Supabase Auth handles server-side token verification |
| Phone OTP | Supabase Auth + Twilio/MessageBird integration |
| 2FA (TOTP) | Custom implementation using `two_factor_secret` in profiles + a TOTP library |
| Rate limiting | Supabase rate limits auth endpoints by default. Add custom limits for API routes. |

---

## MVP Module Priority

> [!IMPORTANT]
> Don't build all 10 modules at once. Ship a focused MVP, validate traction, then expand.

### Phase 1 — Core Loop (Weeks 1-8)
1. **Auth & Users** (Module 9) — Foundation
2. **Pet Profiles** (Module 1) — Core identity
3. **Social Feed** (Module 6) — Engagement & retention
4. **Matchmaking** (Module 2) — The differentiator
5. **Messaging** (Module 8) — Unlocked by matchmaking

**Goal**: Users can sign up, create pet profiles, post content, discover and match with nearby pets, and chat.

### Phase 2 — Monetization (Weeks 9-14)
6. **Marketplace** (Module 3) — Revenue stream
7. **Services & Booking** (Module 4) — Revenue stream

### Phase 3 — Depth & Safety (Weeks 15-20)
8. **Health & Records** (Module 5) — Retention & stickiness
9. **Lost & Found** (Module 7) — Community goodwill
10. **Admin & Moderation** (Module 10) — Required for scale

---

## Lessons from Pulsify — Improvements Applied

Every weakness identified in the [Pulsify OR_Points backlog](file:///e:/3 Joe/2 Gam3a/PetSpot/PulsifyMaterial/OR_Points.md) is addressed in PetSpot's architecture from day one. Here's how each point maps:

---

### ✅ 1. Graceful Shutdown

**Pulsify problem:** No `SIGINT`/`SIGTERM` handlers — server could drop in-flight requests and corrupt database connections on restart.

**PetSpot solution:** Built into `server.ts`:

```typescript
// src/server.ts
import { createServer } from 'http';
import app from './app';
import { supabase } from './config/supabase';

const server = createServer(app);

function gracefulShutdown(signal: string) {
  console.log(`\n${signal} received. Starting graceful shutdown...`);

  // 1. Stop accepting new connections
  server.close(() => {
    console.log('HTTP server closed.');

    // 2. Close Supabase realtime subscriptions
    supabase.removeAllChannels();

    // 3. Flush any pending background job queues
    // (If using BullMQ/Redis, close the worker gracefully)

    console.log('All connections closed. Exiting.');
    process.exit(0);
  });

  // Force kill after 10s if graceful shutdown hangs
  setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10_000);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

server.listen(process.env.PORT || 3000, () => {
  console.log(`PetSpot API running on port ${process.env.PORT || 3000}`);
});
```

> [!NOTE]
> With Supabase (PostgreSQL), there's no persistent Mongoose connection to close. Supabase's JS client uses HTTP requests by default. The main concern is closing Realtime WebSocket channels and any in-flight Edge Function invocations.

---

### ✅ 2. Docker Compose for Local Development

**Pulsify problem:** Required local MongoDB installation. No standardized dev environment.

**PetSpot solution:** `docker-compose.yml` with Supabase local stack:

```yaml
# docker-compose.yml
version: '3.8'
services:
  # Supabase local development stack
  # Uses the official Supabase CLI: `npx supabase start`
  # This spins up: PostgreSQL, Auth, Realtime, Edge Functions, Studio
  # See: https://supabase.com/docs/guides/cli/local-development

  # S3-compatible local storage (MinIO)
  minio:
    image: minio/minio:latest
    ports:
      - '9000:9000'    # S3 API
      - '9001:9001'    # MinIO Console
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data

  # Redis (future: caching, background job queues)
  redis:
    image: redis:7-alpine
    ports:
      - '6379:6379'
    volumes:
      - redis_data:/data

volumes:
  minio_data:
  redis_data:
```

**Developer onboarding:**
```bash
# 1. Start Supabase local (PostgreSQL + Auth + Realtime + Studio)
npx supabase start

# 2. Start MinIO (S3 mock) + Redis
docker compose up -d

# 3. Run migrations
npx supabase db reset

# 4. Start dev server
npm run dev
```

No local database installations required. Fresh developers can be productive in under 5 minutes.

---

### ✅ 3. ESLint Code Quality Checks

**Pulsify problem:** No linting. Inconsistent code style across the team.

**PetSpot solution:** Strict TypeScript ESLint config from day one:

```json
// .eslintrc.json
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "parserOptions": {
    "project": "./tsconfig.json"
  },
  "plugins": ["@typescript-eslint"],
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:@typescript-eslint/recommended-requiring-type-checking"
  ],
  "rules": {
    "@typescript-eslint/no-unused-vars": "error",
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/strict-boolean-expressions": "error",
    "no-console": ["warn", { "allow": ["warn", "error"] }],
    "eqeqeq": "error",
    "no-return-await": "error"
  }
}
```

```json
// package.json scripts
{
  "scripts": {
    "lint": "eslint src/ --ext .ts",
    "lint:fix": "eslint src/ --ext .ts --fix",
    "precommit": "npm run lint"
  }
}
```

Add `husky` + `lint-staged` for pre-commit hooks to catch issues before they reach the repo.

---

### ✅ 4. Automated Swagger API Documentation

**Pulsify problem:** No API docs. Consumers (mobile team) had to read source code.

**PetSpot solution:** Swagger auto-generated from Zod schemas + JSDoc:

```typescript
// src/app.ts
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'PetSpot API',
      version: '1.0.0',
      description: 'Pet social platform API documentation',
    },
    servers: [
      { url: 'http://localhost:3000/api/v1', description: 'Local dev' },
      { url: 'https://api.petspot.app/v1', description: 'Production' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/modules/**/*.routes.ts'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
```

Each route file has JSDoc annotations:
```typescript
// src/modules/pets/pets.routes.ts
/**
 * @openapi
 * /pets:
 *   post:
 *     summary: Create a new pet profile
 *     tags: [Pets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePetRequest'
 *     responses:
 *       201:
 *         description: Pet created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiResponse_Pet'
 */
router.post('/', auth, validate(createPetSchema), petsController.create);
```

Live API docs available at `http://localhost:3000/api-docs` during development.

---

### ✅ 5. Domain-Driven Structure

**Pulsify problem:** Flat folder structure — all controllers in `/controllers`, all services in `/services`. Hard to navigate at scale.

**PetSpot solution:** Already addressed in the MVC section above. Each module is a self-contained folder:

```
src/modules/pets/
  ├── pets.controller.ts
  ├── pets.service.ts
  ├── pets.routes.ts
  ├── pets.validation.ts
  └── breeds.service.ts
```

To find anything pet-related, you look in one folder. No hunting across 5 different directories.

---

### ✅ 6. API Contracts First

**Pulsify problem:** API shape was an afterthought — designed during coding, not before.

**PetSpot solution:** Design-first workflow:

1. **Before coding a module**, define the API contract in a `contracts/` directory:
   ```
   contracts/
   ├── pets.api.yaml          # OpenAPI spec for all /pets endpoints
   ├── matchmaking.api.yaml
   ├── marketplace.api.yaml
   └── ...
   ```

2. **Each contract specifies:**
   - Exact request/response JSON shapes
   - Error response schemas
   - Status codes
   - Pagination format
   - Authentication requirements

3. **Use Zod schemas as the source of truth** — generate TypeScript types AND Swagger docs from the same Zod definition:
   ```typescript
   // src/modules/pets/pets.validation.ts
   import { z } from 'zod';

   export const createPetSchema = z.object({
     name: z.string().min(1).max(50),
     species: z.enum(['dog', 'cat', 'bird', 'fish', 'rabbit', 'reptile', 'hamster', 'other']),
     breed_ids: z.array(z.string().uuid()).optional(),
     gender: z.enum(['male', 'female']).optional(),
     personality_tags: z.array(z.string()).max(10).optional(),
     bio: z.string().max(500).optional(),
   });

   // Type is auto-derived — no manual interface duplication
   export type CreatePetRequest = z.infer<typeof createPetSchema>;
   ```

4. **Import contracts into Postman** workspace for testing. The Swagger `/api-docs` endpoint also serves as living documentation.

---

### ✅ 7. Standardized API Response Envelope

**Pulsify problem:** Controllers returned raw objects (`res.json(track)`). No consistent structure. Error shapes varied wildly.

**PetSpot solution:** Global envelope pattern:

```typescript
// src/common/utils/response.util.ts
import { Response } from 'express';

export interface ApiResponse<T> {
  status: 'success';
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    cursor?: string;
  };
}

export interface ApiErrorResponse {
  status: 'error';
  message: string;
  code: string;           // Machine-readable: 'PET_NOT_FOUND', 'VALIDATION_ERROR'
  details?: unknown;      // Validation errors array, etc.
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200, meta?: ApiResponse<T>['meta']) {
  return res.status(statusCode).json({
    status: 'success',
    data,
    ...(meta && { meta }),
  });
}

export function sendError(res: Response, message: string, code: string, statusCode = 400, details?: unknown) {
  return res.status(statusCode).json({
    status: 'error',
    message,
    code,
    ...(details && { details }),
  });
}
```

```typescript
// Global error handler middleware
// src/common/middleware/errorHandler.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/appError.util';

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      code: err.code,
      ...(err.details && { details: err.details }),
    });
  }

  // Unexpected errors — don't leak internals
  console.error('Unhandled error:', err);
  return res.status(500).json({
    status: 'error',
    message: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
```

Every response the mobile team receives has the **exact same shape**. No guessing.

---

### ✅ 8. S3 Object Naming — UUID-Based, Structured Buckets

**Pulsify problem:** Used `originalname` for S3 keys — caused encoding bugs, security issues (path traversal), and filename collisions.

**PetSpot solution:** UUID naming + structured bucket layout:

```typescript
// src/common/utils/upload.util.ts
import { v4 as uuidv4 } from 'uuid';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const BUCKET_NAME = 'petspot-media';

// Bucket structure:
// petspot-media/
// ├── avatars/{user_id}/{uuid}.webp
// ├── pets/{pet_id}/photos/{uuid}.webp
// ├── pets/{pet_id}/videos/{uuid}.mp4
// ├── posts/{post_id}/{uuid}.webp
// ├── stories/{user_id}/{uuid}.webp
// ├── health/{pet_id}/documents/{uuid}.pdf
// ├── products/{product_id}/{uuid}.webp
// ├── messaging/{thread_id}/{uuid}.webp
// ├── messaging/{thread_id}/voice/{uuid}.ogg
// └── missing-posters/{report_id}/{uuid}.webp

export async function generatePresignedUploadUrl(
  category: 'avatars' | 'pets' | 'posts' | 'stories' | 'health' | 'products' | 'messaging' | 'missing-posters',
  entityId: string,
  subPath: string,      // e.g., 'photos', 'videos', 'documents', 'voice'
  mimeType: string,
): Promise<{ uploadUrl: string; cdnUrl: string }> {
  const ext = mimeType.split('/')[1] || 'bin';
  const key = `${category}/${entityId}/${subPath}/${uuidv4()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: mimeType,
  });

  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
  const cdnUrl = `https://cdn.petspot.app/${key}`;

  return { uploadUrl, cdnUrl };
}
```

**Key rules:**
- `originalname` is **never used** — all filenames are UUIDs
- Content-addressed URLs (UUID in path) = immutable = infinite CDN cache
- Structured paths (`pets/{id}/photos/`) enable per-entity S3 lifecycle rules and easy cleanup on deletion

---

### ✅ 9. Redis for Caching & Background Jobs

**Pulsify problem:** No caching layer. Every request hit MongoDB directly. No background job infrastructure.

**PetSpot solution:** Redis integrated from Phase 2 onward (included in Docker Compose from day one):

| Use Case | Implementation | Phase |
|---|---|---|
| **Feed caching** | Cache assembled feed pages (JSON) for 60s. Invalidate on new post. | Phase 1 |
| **Session/rate limit** | Redis-backed rate limiter (`express-rate-limit` + `rate-limit-redis`) | Phase 1 |
| **Trending hashtags** | Pre-computed every 30 min, stored in Redis sorted set | Phase 1 |
| **Compatibility scores** | Cache per pet-pair, invalidate on profile edit | Phase 1 |
| **Background jobs** | BullMQ queues: image resize, video transcode, notification fan-out | Phase 2 |
| **Real-time presence** | Online/offline status for messaging (Redis pub/sub) | Phase 2 |
| **Hot product data** | Cache popular product listings to reduce DB reads | Phase 2 |

> [!NOTE]
> For MVP (Phase 1), Supabase Edge Functions + pg_cron handle background jobs adequately. Redis/BullMQ becomes necessary when job volume and complexity grow in Phase 2.

---

### ✅ 10. Firebase Integration

**Pulsify problem:** No push notification infrastructure planned.

**PetSpot solution:** Firebase is a core pillar from day one (already in the architecture diagram):

| Feature | Firebase Service | Module |
|---|---|---|
| Push notifications | FCM (Cloud Messaging) | All modules — likes, comments, matches, reminders, alerts |
| Missing pet broadcasts | FCM Topic Messaging | Lost & Found — geo-targeted mass push |
| App integrity | App Check | Anti-bot: prevent fake swipes, fake reviews, metric inflation |
| Analytics | Firebase Analytics | Usage tracking, funnel analysis, engagement metrics |
| Crashlytics | Firebase Crashlytics | React Native crash reporting |

FCM device tokens are stored in `profiles.device_tokens` (jsonb array) and managed per-device for multi-device support.

---

### ✅ 11. TypeScript from Day One

**Pulsify problem:** Pure JavaScript. No compile-time type safety. Refactoring was risky.

**PetSpot solution:** TypeScript is **mandatory** — not a future migration.

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "forceConsistentCasingInFileNames": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

Combined with Zod validation schemas, the entire request → service → response pipeline is fully typed. The compiler catches mismatches between API contracts and implementation before runtime.

---

### Summary: Pulsify → PetSpot Improvement Matrix

| # | Pulsify Gap | PetSpot Solution | Status |
|---|---|---|---|
| 1 | No graceful shutdown | `SIGINT`/`SIGTERM` handlers in `server.ts` | ✅ Built-in |
| 2 | No Docker dev environment | Docker Compose + Supabase CLI local stack | ✅ Built-in |
| 3 | No linting | Strict TypeScript ESLint + husky pre-commit | ✅ Built-in |
| 4 | No API documentation | Swagger auto-generated from Zod + JSDoc | ✅ Built-in |
| 5 | Flat folder structure | Domain-driven module folders (MVC) | ✅ Built-in |
| 6 | No API contract workflow | Zod schemas = source of truth for types + docs | ✅ Built-in |
| 7 | Raw JSON responses | Global envelope pattern (`sendSuccess`/`sendError`) | ✅ Built-in |
| 8 | `originalname` in S3 | UUID naming + structured bucket paths | ✅ Built-in |
| 9 | No caching/job queue | Redis in Docker Compose, BullMQ for Phase 2 | ✅ Planned |
| 10 | No push notifications | FCM + App Check from day one | ✅ Built-in |
| 11 | Plain JavaScript | TypeScript strict mode, mandatory | ✅ Built-in |

---

## Open Questions

> [!NOTE]
> These decisions don't need to be made now but should be resolved before Phase 2.

1. **Payment gateway**: Fawry vs. Paymob vs. Stripe Egypt — which has better developer UX and lower fees for EGP transactions?
2. **Video transcoding**: Edge Function (cheap, slow) vs. AWS MediaConvert (expensive, fast, scalable) — depends on expected video upload volume.
3. **Search engine**: Supabase `pg_trgm` + full-text search is sufficient for MVP. At 50K+ products, consider migrating product/provider search to Typesense (self-hosted on Hetzner for cost).
4. **Admin panel**: Build with Next.js on Vercel, or use Supabase Studio's built-in dashboard for early-stage moderation?
5. **Walk tracking relay**: Defer until user volume justifies the cost. Start with batch + interpolation approach.
6. **Express vs. Hono**: For Supabase Edge Functions (Deno runtime), consider Hono as a lighter alternative to Express. Evaluate during Phase 1 prototyping.

---

## Technology Stack Summary

| Layer | Technology | Region | Purpose |
|---|---|---|---|
| **Mobile** | React Native (Expo) | Client-side | iOS + Android single codebase |
| **Backend Pattern** | MVC + Domain-Driven Modules | — | TypeScript, Express, Zod validation |
| **Auth** | Supabase Auth | Frankfurt | JWT, OAuth, OTP |
| **Database** | Supabase PostgreSQL + PostGIS | Frankfurt | All structured data + geo queries |
| **Realtime** | Supabase Realtime | Frankfurt | Chat WebSocket, live updates |
| **Edge Functions** | Supabase Edge Functions (Deno) | Frankfurt | Background jobs, webhooks, API logic |
| **Media Storage** | AWS S3 | Frankfurt (`eu-central-1`) | All binary assets (photos, videos, docs) |
| **CDN** | AWS CloudFront | Cairo edge node | Media delivery to Egyptian users |
| **Caching / Jobs** | Redis + BullMQ | Local / co-located | Feed cache, rate limits, background queues |
| **Push Notifications** | Firebase Cloud Messaging | Global | Cross-platform push, App Check |
| **API Documentation** | Swagger (auto-generated) | — | Zod + JSDoc → OpenAPI spec |
| **Code Quality** | ESLint + TypeScript strict + Husky | — | Pre-commit linting, type safety |
| **Admin Panel** | Next.js (Vercel) | Edge | Separate web app for moderation |
| **Monitoring** | Supabase Dashboard + CloudWatch | N/A | Metrics, alerts, cost tracking |
