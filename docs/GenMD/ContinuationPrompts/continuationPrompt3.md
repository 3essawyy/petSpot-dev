# PetSpot Continuation Prompt 3

We are building **PetSpot**, a comprehensive pet-centric platform (Matchmaking, Social Feed, Services, Marketplace, Lost & Found, Health Tracking).
The backend uses **NestJS** (Domain-Driven Design) + **Supabase** (PostgreSQL + Auth) + **AWS S3/CloudFront**.

## What we have completed:

1. **Architecture & Foundation:** NestJS with global `HttpExceptionFilter`, `ResponseInterceptor`, `ZodValidationPipe`, `AuthGuard`, `RolesGuard`, `@CurrentUser()`, `@Roles()` decorators. All in `src/common/`.

2. **Auth Module — COMPLETE:** All 15 endpoints fully implemented, tested, and documented.
   - Public: `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email`
   - Protected: `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/upload-avatar`, `POST /auth/phone/send-otp`, `POST /auth/phone/verify-otp`, `POST /auth/device-token`, `DELETE /auth/device-token`, `DELETE /auth/account`
   - Auth uses Supabase Auth (JWT). `AuthGuard` verifies token via `supabase.auth.getUser()` and attaches `AuthUser` to request.
   - All DTOs use Zod (runtime validation). Parallel Swagger DTO classes for docs only.

3. **Database Schema:** 7 migration files pushed to remote Supabase project `jizlcbvievtkvgsjumkp`:
   - `001_extensions_and_enums.sql`
   - `002_auth_and_profiles.sql`
   - `003_pet_profiles.sql`
   - `004_social_and_threads.sql`
   - `005_matchmaking.sql`
   - `006_messaging.sql`
   - `007_remaining_modules.sql`

4. **API Documentation:**
   - Swagger UI at `http://localhost:3000/api-docs` (rich, interactive, `persistAuthorization: true`)
   - Markdown reference: `docs/api/auth-api.md` (LLM-optimised, auto-generated)
   - Postman collection: `docs/api/PetSpot_Auth.postman_collection.json`
   - To regenerate after adding new modules: `npm run docs:generate` (server must be running)

5. **Response envelope:**
   - Success: `{ status: "success", data: <payload> }`
   - Error: `{ status: "error", code: string, message: string }`

## Shared Types
```typescript
type UserRole = 'owner' | 'service_provider' | 'vendor' | 'moderator' | 'admin';
type AccountType = 'pet_owner' | 'service_provider' | 'vendor';

interface AuthUser {
  id: string;
  email: string;
  roles: UserRole[];
  account_type: AccountType;
  display_name: string;
  is_verified: boolean;
  is_active: boolean;
  is_suspended: boolean;
}
```

## What needs to be done next:

1. **Testing the Auth Module (Current Priority)**
   - The user has configured the `.env` with Supabase credentials but has not fully tested the 15 Auth endpoints yet.
   - Wait for the user to finish testing Auth (Signup, Login, Profiles) using Swagger or Postman. Assist with any bugs or questions that arise during this testing phase.

2. **Pet Profiles Module (Module 1)** — next backend priority
   - NestJS module: `src/pets/`
   - Endpoints: `POST /pets`, `GET /pets`, `GET /pets/:petId`, `PATCH /pets/:petId`, `DELETE /pets/:petId`
   - Also: `POST /pets/:petId/photos`, `DELETE /pets/:petId/photos/:index`, `GET /pets/breeds` (search)
   - Zod DTOs: `createPetSchema`, `updatePetSchema`, `addPhotoSchema`
   - Supabase tables: `pets`, `breeds` (already migrated)
   - PostGIS: `pets.location` is a `geography(Point, 4326)` column
   - Business logic: breed validation (breeds must match species), visibility enforcement (public/friends_only/private), memorial mode on delete
   - After implementation: run `npm run docs:generate` to update `docs/api/pets-api.md`

2. **After Pet Profiles is solid → Auth + Users frontend module**
   - Inject `docs/api/auth-api.md` into the frontend continuation prompt
