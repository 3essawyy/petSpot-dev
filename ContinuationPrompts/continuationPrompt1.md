# PetSpot — Continuation Prompt (Next Session)

---

## Context: What We've Built So Far

This session established the full design foundation for **PetSpot**, a pet social platform targeting the Egyptian market. Here is everything that was produced:

### Files Created (all in `e:\3 Joe\2 Gam3a\PetSpot\`)

| File | Purpose |
|---|---|
| `PetSpot_modules.md` | Full module breakdown — 10 modules, features, data models (pre-existing reference) |
| `PetSpot_dbSchema.txt` | DBML-style schema (conceptual version, MongoDB conventions — now superseded) |
| `PetSpot_dbSchema.sql` | **Final schema** — PostgreSQL/Supabase-native SQL. UUID PKs, PostGIS, RLS, triggers, indexes |
| `PetSpot_architecture.md` | **Final architecture plan** — full hybrid Supabase + AWS + MVC breakdown |
| `PulsifyMaterial/OR_Points.md` | Lessons from the previous project (Pulsify) — 11 improvements, all addressed |

---

## What Was Decided — Key Design Decisions

### Infrastructure (Hybrid Architecture)
- **Supabase** (Frankfurt) — Auth, PostgreSQL + PostGIS, Realtime WebSocket, Edge Functions
- **AWS S3** (`eu-central-1`) — All media storage (photos, videos, voice, PDFs)
- **AWS CloudFront** (Cairo edge node) — CDN in front of S3 for Egyptian users
- **Firebase FCM** — Push notifications + App Check (anti-bot)
- **Redis + BullMQ** — Caching and background job queues (Phase 2)

### Backend Pattern
- **MVC + Domain-Driven Structure** (TypeScript, Express or Hono)
- Each module is a self-contained folder: `src/modules/{module}/`
  - `{module}.controller.ts` — HTTP layer only
  - `{module}.service.ts` — All business logic
  - `{module}.routes.ts` — Router definitions + Swagger JSDoc
  - `{module}.validation.ts` — Zod schemas (source of truth for types + API docs)
- `src/common/` — Shared middleware (auth, roles, rateLimit, validate, errorHandler), utils (sendSuccess/sendError envelope, S3 UUID uploader, pagination, geo)

### Database (PostgreSQL/Supabase)
- Full schema in `PetSpot_dbSchema.sql`
- PostGIS `geography(Point, 4326)` for all geo columns
- `text[]` / `species[]` native arrays with GIN indexes
- `jsonb` for complex embedded objects
- RLS enabled on all tables (policy stubs provided)
- Triggers for `updated_at`, counter maintenance (followers, pets, ratings)

### From Pulsify Lessons — All 11 Baked In
1. Graceful shutdown (`SIGINT`/`SIGTERM` in `server.ts`)
2. Docker Compose (Supabase CLI + MinIO + Redis)
3. Strict TypeScript ESLint + Husky pre-commit hooks
4. Swagger auto-generated from Zod + JSDoc
5. Domain-driven folder structure (MVC)
6. API contracts first (Zod = source of truth)
7. Global response envelope (`sendSuccess`/`sendError`)
8. UUID-based S3 object naming + structured bucket paths
9. Redis caching + BullMQ job queues
10. Firebase FCM + App Check
11. TypeScript strict mode — mandatory, not a migration

### MVP Phasing
- **Phase 1** (Weeks 1–8): Auth, Pet Profiles, Social Feed, Matchmaking, Messaging
- **Phase 2** (Weeks 9–14): Marketplace, Services & Booking
- **Phase 3** (Weeks 15–20): Health Records, Lost & Found, Admin & Moderation

---

## Your Task for This Session

**Goal:** Take everything above and produce a granular, sequenced implementation plan that breaks the project into the smallest meaningful units of work.

### Specifically, do the following:

---

### Step 1 — Read All Context Files First

Before doing anything, read these files in full:

1. `e:\3 Joe\2 Gam3a\PetSpot\PetSpot_modules.md` — module feature requirements
2. `e:\3 Joe\2 Gam3a\PetSpot\PetSpot_dbSchema.sql` — the full Supabase schema
3. `e:\3 Joe\2 Gam3a\PetSpot\PetSpot_architecture.md` — the full architecture plan

---

### Step 2 — Produce the Implementation Plan

Create a file at `e:\3 Joe\2 Gam3a\PetSpot\PetSpot_implementation_plan.md`.

The plan should cover **Phase 1 only** (Auth, Pets, Social Feed, Matchmaking, Messaging) in maximum detail, and provide a high-level outline for Phases 2 and 3.

Structure each Phase 1 module as follows:

#### For each module:

**A. Project Scaffolding Tasks** (one-time, done before any module work)
- Repo initialization (TypeScript, ESLint, Husky, tsconfig)
- Docker Compose setup
- Supabase project setup + CLI local dev
- Express/Hono app skeleton (`app.ts`, `server.ts`, graceful shutdown)
- Common middleware wiring (auth, roles, validate, errorHandler)
- `sendSuccess` / `sendError` utilities
- S3 UUID uploader utility
- Swagger setup (`/api-docs` route)
- `.env.example` with all required keys

**B. Database Tasks** (per module)
- Which tables from `PetSpot_dbSchema.sql` are needed
- Which migrations to write (in order)
- Which RLS policies to define
- Which triggers/functions to add

**C. API Endpoints** (per module)
- List every route: `METHOD /path` → controller → service → what it does
- Note which endpoints require auth, which are public
- Note any special middleware (rate limiting, file upload, etc.)

**D. Business Logic Tasks** (per module)
- Service-layer logic to implement
- Edge cases and validation rules
- Any background jobs tied to this module

**E. Integration Points** (per module)
- Which other modules does this touch?
- What events does it emit to the notification system?
- What S3 paths does it use?

**F. Testing Checklist** (per module)
- Key unit tests (service layer, mocked Supabase)
- Key integration tests (supertest, API routes)

---

### Step 3 — Produce a Sequenced Task List

After the full plan, produce a flat prioritized task list in this format:

```
## Master Task List

### 🏗️ Scaffolding (do first, blocks everything)
- [ ] Initialize TypeScript project with strict tsconfig
- [ ] Set up ESLint + Husky + lint-staged
- [ ] Write docker-compose.yml (Supabase CLI + MinIO + Redis)
- [ ] ...

### 🗄️ Database — Phase 1
- [ ] Write and run migration: users/profiles + auth tables
- [ ] Write RLS policies for profiles
- [ ] Write migration: pets + breeds tables
- [ ] ...

### 🔐 Module: Auth (Module 9)
- [ ] auth.validation.ts — Zod schemas for signup, login, OTP
- [ ] auth.service.ts — signup, login, refresh, logout logic
- [ ] auth.controller.ts — route handlers
- [ ] auth.routes.ts — router + Swagger JSDoc
- [ ] Integration test: POST /auth/signup
- [ ] ...

### 🐾 Module: Pet Profiles (Module 1)
- [ ] ...

### 📱 Module: Social Feed (Module 6)
- [ ] ...

### 💘 Module: Matchmaking (Module 2)
- [ ] ...

### 💬 Module: Messaging (Module 8)
- [ ] ...
```

---

### Step 4 — Flag Any Open Decisions

List any decisions that need to be made before implementation can start:
- Express vs. Hono (for the API server)
- Payment gateway (Fawry vs. Paymob — Phase 2 only, but decide early)
- Any schema ambiguities discovered while planning
- RLS policy patterns to standardize

---

### Constraints for the AI

- **Do not start coding yet.** This session is planning only.
- The implementation plan should be detailed enough that any developer can pick up a task without needing to re-read the architecture document.
- Every API endpoint should have its HTTP method, path, auth requirement, request shape, and response shape specified.
- Reference the schema file columns by their exact names from `PetSpot_dbSchema.sql`.
- Follow the MVC rules strictly: controllers call services, services call Supabase, no DB access in controllers.
- All OR_Points improvements are non-negotiable — they must be reflected in every task.

---

## Quick Reference — Key Technical Decisions

```
Runtime:        Node.js (TypeScript strict)
Framework:      Express.js (or Hono — TBD)
Validation:     Zod (schemas = types + API docs)
Auth:           Supabase Auth (JWT)
Database:       Supabase PostgreSQL + PostGIS (Frankfurt)
ORM:            Supabase JS client (@supabase/supabase-js v2) — no ORM
Realtime:       Supabase Realtime (WebSocket channels)
Media:          AWS S3 (eu-central-1) + CloudFront (Cairo edge)
Push:           Firebase Admin SDK (FCM)
Cache/Jobs:     Redis + BullMQ (Phase 2)
API Docs:       swagger-ui-express + swagger-jsdoc
Testing:        Vitest (unit) + Supertest (integration)
Linting:        @typescript-eslint strict + husky + lint-staged
Docker:         Supabase CLI local + MinIO (S3 mock) + Redis
```

---

*Generated at the end of the PetSpot design session — June 8, 2026*
