# PetSpot — Implementation Plan

> **Scope**: Phase 1 deep-dive (Auth, Pet Profiles, Social Feed, Matchmaking, Messaging) + high-level Phase 2 & 3 outline
> **Created**: June 2026
> **Status**: Planning — do not start coding until this document is approved

---

## Table of Contents

1. [A. Project Scaffolding (one-time, blocks everything)](#a-project-scaffolding)
2. [Module: Auth & User Management (Module 9)](#module-auth--user-management-module-9)
3. [Module: Pet Profiles (Module 1)](#module-pet-profiles-module-1)
4. [Module: Social Feed (Module 6)](#module-social-feed-module-6)
5. [Module: Matchmaking (Module 2)](#module-matchmaking-module-2)
6. [Module: Messaging (Module 8)](#module-messaging-module-8)
7. [Phase 2 & 3 — High-Level Outline](#phase-2--3--high-level-outline)
8. [Master Task List](#master-task-list)
9. [Open Decisions](#open-decisions)

---

## A. Project Scaffolding

> These tasks must be completed **before** any module work begins. Everything else depends on them.

### A1. Repository & TypeScript Setup

**Files to create:**

| File | Purpose |
|---|---|
| `package.json` | Dependencies, scripts (`dev`, `build`, `lint`, `test`) |
| `tsconfig.json` | Strict TypeScript config (as per architecture doc) |
| `.eslintrc.json` | Strict `@typescript-eslint` config (as per architecture doc) |
| `.prettierrc` | Code formatting config |
| `.gitignore` | node_modules, dist, .env, supabase/.branches |
| `.env.example` | All required environment variable keys (see below) |
| `Dockerfile` | Production container image |

**`.env.example` — complete key list:**
```env
# Server
PORT=3000
NODE_ENV=development

# Supabase
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # Server-side only — never expose to client
SUPABASE_JWT_SECRET=           # For manual JWT verification

# AWS
AWS_REGION=eu-central-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=petspot-media
CLOUDFRONT_DOMAIN=cdn.petspot.app
CLOUDFRONT_KEY_PAIR_ID=        # For signed URLs (private content)
CLOUDFRONT_PRIVATE_KEY=        # PEM string

# Firebase Admin SDK
FIREBASE_PROJECT_ID=
FIREBASE_PRIVATE_KEY=
FIREBASE_CLIENT_EMAIL=

# Redis (Phase 1 rate-limiting, Phase 2 caching/jobs)
REDIS_URL=redis://localhost:6379

# Feature flags (local override)
BREEDING_MODE_ENABLED=false
```

**`tsconfig.json`** — exact config from architecture doc:
```json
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

**`package.json` scripts:**
```json
{
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main",
    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\"",
    "lint:fix": "eslint \"{src,apps,libs,test}/**/*.ts\" --fix",
    "test": "jest",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "test:cov": "jest --coverage"
  }
}
```

**`tsconfig.json`** — NestJS-compatible config:
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": true,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

**Key dev dependencies:**
- `typescript`, `ts-node`, `@nestjs/cli`
- `eslint`, `@typescript-eslint/parser`, `@typescript-eslint/eslint-plugin`
- `husky`, `lint-staged`
- `jest`, `@nestjs/testing`, `supertest`, `@types/supertest`

**Key runtime dependencies:**
- `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` — NestJS framework
- `@nestjs/swagger` — API docs via decorators (replaces swagger-jsdoc)
- `@nestjs/throttler` — rate limiting (replaces express-rate-limit)
- `@nestjs/config` — env management
- `reflect-metadata`, `rxjs` — NestJS runtime requirements
- `@supabase/supabase-js@2`
- `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`
- `firebase-admin`
- `zod` — still used for schema validation via a custom `ZodValidationPipe`
- `ioredis`
- `uuid`

---

### A2. Docker Compose & Local Dev Environment

**`docker-compose.yml`** — exactly as per architecture doc:
```yaml
version: '3.8'
services:
  minio:
    image: minio/minio:latest
    ports:
      - '9000:9000'
      - '9001:9001'
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data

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

**Developer onboarding sequence:**
```bash
npx supabase start          # Spins up PostgreSQL + Auth + Realtime + Studio
docker compose up -d        # MinIO + Redis
npx supabase db reset       # Run all migrations + seed
npm run dev
```

---

### A3. Supabase Project Setup

**Tasks:**
1. Create Supabase project (Frankfurt `eu-central-1` region)
2. Install Supabase CLI: `npm install -g supabase`
3. Initialize local config: `npx supabase init`
4. Link to remote project: `npx supabase link --project-ref <ref>`
5. Enable required extensions in Supabase dashboard:
   - `pgcrypto` — `gen_random_uuid()`
   - `postgis` — geography columns
   - `pg_trgm` — fuzzy text search
6. Create migration files from `PetSpot_dbSchema.sql` (split by module — see Database Tasks per module below)
7. Configure `supabase/seed.sql` with:
   - Breed database (FCI/AKC registry data)
   - Feature flags initial records
   - Test user + pet data

---

### A4. NestJS App Skeleton

**`src/main.ts`** — bootstrap + graceful shutdown:
```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Global guards, pipes, interceptors, filters
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('PetSpot API')
    .setDescription('PetSpot backend API documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);

  await app.listen(process.env['PORT'] ?? 3000);

  // Graceful shutdown (SIGINT / SIGTERM)
  process.on('SIGINT', async () => {
    console.log('Shutting down gracefully...');
    await app.close();
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await app.close();
    process.exit(0);
  });
}

bootstrap();
```

**`src/app.module.ts`** — root module, imports everything:
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { PetsModule } from './pets/pets.module';
// ... other modules

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60, limit: 100 }]), // global rate limit
    AuthModule,
    PetsModule,
    // ...
  ],
})
export class AppModule {}
```

---

### A5. Common Guards, Filters, Pipes & Utilities

**Files to implement (in order):**

#### `src/common/filters/http-exception.filter.ts`
Global exception filter — replaces Express `errorHandler.middleware.ts`:
```typescript
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    // AppError / HttpException → structured { status: 'error', code, message }
    // Unknown errors → 500 without leaking internals
  }
}
```

#### `src/common/interceptors/response.interceptor.ts`
Wraps every 2xx response in the success envelope automatically:
```typescript
// Every controller return value is wrapped:
{ status: 'success', data: T, meta?: { page, limit, total, cursor } }
```
Controllers just `return data;` — no need to call `sendSuccess()` manually.

#### `src/common/guards/auth.guard.ts`
- Implements `CanActivate`
- Extracts `Authorization: Bearer <token>` header
- Verifies JWT via `supabase.auth.getUser(token)`
- Attaches `user` to `request` object
- Throws `UnauthorizedException` on failure
- Apply with `@UseGuards(AuthGuard)` on controllers/routes

#### `src/common/guards/roles.guard.ts`
```typescript
@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get<UserRole[]>('roles', context.getHandler());
    const user = context.switchToHttp().getRequest().user;
    return roles.some(r => user.roles.includes(r));
  }
}
// Usage: @Roles('admin') @UseGuards(AuthGuard, RolesGuard)
```

#### `src/common/decorators/roles.decorator.ts`
```typescript
export const Roles = (...roles: UserRole[]) => SetMetadata('roles', roles);
```

#### `src/common/decorators/current-user.decorator.ts`
```typescript
export const CurrentUser = createParamDecorator(
  (_, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user
);
// Usage in controller: signup(@CurrentUser() user: AuthUser)
```

#### `src/common/pipes/zod-validation.pipe.ts`
- Accepts a Zod schema as constructor arg
- Validates the incoming value (body / query / param)
- On failure: throws `BadRequestException` with Zod error details
- On success: returns the parsed/coerced value

#### `src/common/utils/upload.util.ts`
- `generatePresignedUploadUrl(category, entityId, subPath, mimeType)` — returns `{ uploadUrl, cdnUrl }`
- UUID-based key generation — exact implementation from architecture doc
- Bucket structure as defined in architecture doc

#### `src/common/utils/pagination.util.ts`
- `paginate(query, { page, limit })` — offset-based for simple cases
- `cursorPaginate(query, { cursor, limit })` — for feeds
- Returns `PaginatedResult<T>` with `{ data, meta: { cursor, hasMore, total? } }`

#### `src/common/utils/geo.util.ts`
- `buildRadiusQuery(lat, lng, radiusKm)` — produces PostGIS `ST_DWithin` condition
- `formatGeoPoint(lat, lng)` — produces `ST_MakePoint(lng, lat)::geography` string for queries

#### `src/config/supabase.ts`
- Initializes and exports the Supabase admin client (service role key)
- Initializes and exports the Supabase anon client
- Validates env vars via Zod on import

#### `src/config/s3.ts`
- Initializes and exports AWS S3 client with region config

#### `src/config/firebase.ts`
- Initializes Firebase Admin SDK with service account credentials
- Exports `messaging` for FCM push sends

#### `src/config/env.ts`
- Validates all required env vars using Zod on app startup
- Throws descriptive error if any are missing → prevents silent misconfiguration

---

### A6. Swagger Setup

- `@nestjs/swagger` configured in `src/main.ts` via `SwaggerModule.setup()`
- OpenAPI 3.0, `bearerAuth` security scheme added via `DocumentBuilder`
- Controllers decorated with `@ApiTags()`, `@ApiBearerAuth()`, `@ApiOperation()`, `@ApiResponse()`
- DTOs decorated with `@ApiProperty()` for automatic schema generation
- Live at: `GET /api-docs`
- **No manual JSDoc annotations needed** — decorators on controllers/DTOs generate the spec automatically

---

## Module: Auth & User Management (Module 9)

> Foundation for everything. Must be completed first.

### B. Database Tasks

**Tables needed** (from `PetSpot_dbSchema.sql`):
- `profiles` — extends `auth.users`
- `refresh_tokens` — custom token layer (optional if relying on Supabase Auth fully)
- `verification_requests` — for email/phone/ID verification

**Migration: `001_auth_profiles.sql`**
```sql
-- Create custom types (enums):
CREATE TYPE auth_provider AS ENUM ('email', 'google', 'apple', 'facebook', 'phone');
CREATE TYPE account_type AS ENUM ('pet_owner', 'service_provider', 'vendor');
CREATE TYPE user_role AS ENUM ('owner', 'service_provider', 'vendor', 'moderator', 'admin');
CREATE TYPE verification_type AS ENUM ('email', 'phone', 'id_document');
CREATE TYPE verification_status AS ENUM ('pending', 'approved', 'rejected');

-- Create profiles table (full schema from dbSchema.sql)
CREATE TABLE profiles ( ... );

-- Indexes
CREATE INDEX idx_profiles_location_city ON profiles (location_city);
CREATE INDEX idx_profiles_account_type  ON profiles (account_type);
```

**Migration: `002_auth_tokens.sql`**
```sql
CREATE TABLE refresh_tokens ( ... );
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);
```

**Migration: `003_verification_requests.sql`**
```sql
CREATE TABLE verification_requests ( ... );
CREATE INDEX idx_verif_req_user_id ON verification_requests (user_id);
CREATE INDEX idx_verif_req_status  ON verification_requests (status);
CREATE UNIQUE INDEX idx_verif_req_user_type_pending ON verification_requests (user_id, type) WHERE status = 'pending';
```

**RLS Policies:**
```sql
-- profiles: anyone can read non-private profiles
CREATE POLICY "Public profiles viewable"
  ON profiles FOR SELECT USING (NOT is_private OR id = auth.uid());

-- profiles: only self-update
CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- profiles: auto-insert on signup (via Supabase hook / trigger)
CREATE POLICY "Users insert own profile"
  ON profiles FOR INSERT WITH CHECK (id = auth.uid());

-- verification_requests: users see their own requests
CREATE POLICY "Users see own verif requests"
  ON verification_requests FOR SELECT USING (user_id = auth.uid());

-- verification_requests: users create their own
CREATE POLICY "Users create verif requests"
  ON verification_requests FOR INSERT WITH CHECK (user_id = auth.uid());
```

**Triggers:**
```sql
-- Auto-update profiles.updated_at
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-create profile on auth.users insert (Supabase hook):
-- Configure in Supabase Dashboard → Auth → Hooks → "After user created"
-- Alternatively, use a database trigger on auth.users INSERT
```

---

### C1. API Endpoints — Auth Module (9a)

Base path: `/api/v1/auth`

All auth endpoints use `authLimiter` rate limiter (5 req/15min per IP).

#### `POST /auth/signup`
- **Auth**: Public
- **Body**: `{ email, password, display_name, account_type, phone? }`
- **Zod schema**:
  ```typescript
  z.object({
    email: z.string().email(),
    password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
    display_name: z.string().min(2).max(50),
    account_type: z.enum(['pet_owner', 'service_provider', 'vendor']),
    phone: z.string().regex(/^\+20[0-9]{10}$/).optional(),
  })
  ```
- **Flow**: `authController.signup` → `authService.signup`
  1. Call `supabase.auth.signUp({ email, password })`
  2. Insert into `profiles` (id = Supabase auth UID, display_name, account_type, roles = `['owner']`)
  3. Trigger email verification (Supabase handles automatically)
- **Response 201**:
  ```json
  { "status": "success", "data": { "user": { "id", "email", "display_name" }, "message": "Verification email sent" } }
  ```
- **Errors**: `VALIDATION_ERROR` (400), `EMAIL_ALREADY_EXISTS` (409)

#### `POST /auth/login`
- **Auth**: Public
- **Body**: `{ email, password }`
- **Flow**: `authController.login` → `authService.login`
  1. Call `supabase.auth.signInWithPassword({ email, password })`
  2. Update `profiles.last_login_at = now()`
  3. Return tokens from Supabase
- **Response 200**:
  ```json
  { "status": "success", "data": { "access_token", "refresh_token", "expires_at", "user": { "id", "display_name", "roles", "account_type" } } }
  ```
- **Errors**: `INVALID_CREDENTIALS` (401), `ACCOUNT_SUSPENDED` (403), `EMAIL_NOT_VERIFIED` (403)

#### `POST /auth/refresh`
- **Auth**: Public (uses refresh_token)
- **Body**: `{ refresh_token }`
- **Flow**: `authService.refreshToken`
  1. Call `supabase.auth.refreshSession({ refresh_token })`
- **Response 200**: `{ access_token, refresh_token, expires_at }`
- **Errors**: `INVALID_REFRESH_TOKEN` (401), `TOKEN_EXPIRED` (401)

#### `POST /auth/logout`
- **Auth**: Required (Bearer token)
- **Body**: `{}` (optional: `{ all_devices: true }`)
- **Flow**: `authService.logout`
  1. Call `supabase.auth.signOut()`
  2. If `all_devices`, revoke all refresh tokens for user in `refresh_tokens` table
- **Response 200**: `{ "message": "Logged out successfully" }`

#### `POST /auth/forgot-password`
- **Auth**: Public
- **Body**: `{ email }`
- **Flow**: `authService.forgotPassword`
  1. Call `supabase.auth.resetPasswordForEmail(email)`
- **Response 200**: `{ "message": "Reset email sent if account exists" }` ← always return this to prevent email enumeration

#### `POST /auth/reset-password`
- **Auth**: Public (uses one-time token from email link)
- **Body**: `{ token, new_password }`
- **Flow**: `authService.resetPassword`
  1. Call `supabase.auth.updateUser({ password: new_password })` (after exchanging OTP token)
- **Response 200**: `{ "message": "Password updated successfully" }`

#### `POST /auth/verify-email`
- **Auth**: Public (OTP token from email)
- **Body**: `{ token, type: 'email' }`
- **Flow**: Supabase handles via redirect → custom `GET /auth/callback` route
- Alternatively: `supabase.auth.verifyOtp({ token, type: 'email' })`

#### `POST /auth/phone/send-otp`
- **Auth**: Required (Bearer)
- **Body**: `{ phone }` — Egyptian phone: `+20xxxxxxxxxx`
- **Flow**: `authService.sendPhoneOtp`
  1. Call `supabase.auth.signInWithOtp({ phone })`
- **Response 200**: `{ "message": "OTP sent" }`
- **Middleware**: `authLimiter`

#### `POST /auth/phone/verify-otp`
- **Auth**: Required (Bearer)
- **Body**: `{ phone, token }`
- **Flow**: `authService.verifyPhoneOtp`
  1. Call `supabase.auth.verifyOtp({ phone, token, type: 'sms' })`
  2. Update `profiles.phone = phone, is_verified = true`
- **Response 200**: `{ "message": "Phone verified successfully" }`

---

### C2. API Endpoints — Users Module (9b)

Base path: `/api/v1/users`

#### `GET /users/me`
- **Auth**: Required (Bearer)
- **Flow**: `usersController.getMe` → `usersService.getMe`
  1. Fetch `profiles` row where `id = req.user.id`
  2. Include pet count, follower counts
- **Response 200**: Full profile object

#### `PATCH /users/me`
- **Auth**: Required (Bearer)
- **Body**: `{ display_name?, bio?, avatar_url?, location_city?, notification_preferences? }`
- **Flow**: `usersService.updateProfile`
  1. Update `profiles` row
  2. Return updated profile
- **Response 200**: Updated profile object

#### `POST /users/me/avatar`
- **Auth**: Required (Bearer)
- **Middleware**: `uploadLimiter`
- **Body**: `{ mime_type: 'image/jpeg' | 'image/webp' | 'image/png' }`
- **Flow**: `usersService.getAvatarUploadUrl`
  1. Call `generatePresignedUploadUrl('avatars', req.user.id, 'profile', mimeType)`
  2. Return pre-signed S3 upload URL + final CDN URL
- **Response 200**: `{ upload_url, cdn_url }` — client uploads directly to S3, then calls PATCH /users/me with avatar_url

#### `POST /users/me/device-token`
- **Auth**: Required (Bearer)
- **Body**: `{ token: string, platform: 'ios' | 'android' | 'web' }`
- **Flow**: `usersService.registerDeviceToken`
  1. Upsert token into `profiles.device_tokens`
- **Response 200**: `{ "message": "Token registered" }`

#### `DELETE /users/me/device-token`
- **Auth**: Required (Bearer)
- **Body**: `{ token: string }`
- **Flow**: `usersService.removeDeviceToken`
  1. Remove token from `profiles.device_tokens`
- **Response 200**: `{ "message": "Token removed" }`

#### `DELETE /users/me/account`
- **Auth**: Required (Bearer)
- **Body**: `{ confirm: true }`
- **Flow**: `usersService.deleteAccount`
  1. Set `profiles.is_active = false` — soft delete
  2. Schedule hard delete after 30 days via Edge Function / pg_cron
- **Response 200**: `{ "message": "Account scheduled for deletion. You have 30 days to recover." }`

---

### D. Business Logic Tasks

**`src/modules/auth/auth.service.ts`**:

1. **`signup(data)`**:
   - Validate no existing email/phone clash before calling Supabase Auth
   - Supabase `signUp` → then upsert `profiles` row (in case Supabase hook didn't fire)
   - Role defaults: `pet_owner` → `roles = ['owner']`; `service_provider` → `roles = ['service_provider']`; `vendor` → `roles = ['vendor']`

2. **`login(email, password)`**:
   - Check `profiles.is_active` — if false, return `ACCOUNT_DELETED` error
   - Check `profiles.is_suspended` — if true, return `ACCOUNT_SUSPENDED` error with suspension details
   - On success, update `last_login_at`

3. **Edge cases**:
   - Social login (Google/Apple/Facebook): handled by Supabase Auth OAuth flow. Backend needs to handle the Supabase callback and ensure `profiles` row exists (create if first login).
   - If email is already used with a different auth_provider → return `EMAIL_PROVIDER_MISMATCH` error
   - Password strength: enforce at Zod layer (`min(8)`, at least 1 uppercase, 1 number)

**`src/modules/users/users.service.ts`**:

1. **`getMe(userId)`**:
   - Join `profiles` with a count of pets (or use `profiles.pet_count` denormalized counter)
   - Strip sensitive fields: `two_factor_secret`, `device_tokens` raw data

2. **Device token management** (called by mobile app after FCM registration):
   - `registerDeviceToken(userId, token, platform)` — upsert into `profiles.device_tokens` jsonb array
   - `removeDeviceToken(userId, token)` — filter out on logout

---

### E. Integration Points

- **Profiles table is a dependency of ALL modules** — every module references `profiles(id)`
- **Notifications module**: Signup triggers a welcome notification
- **No S3 usage** in auth except avatar upload (presigned URL)
- **FCM**: Device token stored in `profiles.device_tokens` — used by every module that sends push notifications

---

### F. Testing Checklist

**Unit tests (`tests/unit/auth.service.test.ts`):**
- [ ] `signup` — happy path: creates profile correctly
- [ ] `signup` — duplicate email: returns 409
- [ ] `login` — invalid credentials: returns 401
- [ ] `login` — suspended account: returns 403
- [ ] `refreshToken` — expired token: returns 401
- [ ] `deleteAccount` — sets is_active = false, does NOT hard delete

**Integration tests (`tests/integration/auth.routes.test.ts`):**
- [ ] `POST /auth/signup` — 201 + correct envelope shape
- [ ] `POST /auth/login` — 200 + access_token present
- [ ] `GET /auth/me` — 200 with valid token; 401 with no token
- [ ] `PATCH /auth/me` — 200 updates display_name
- [ ] `POST /auth/forgot-password` — always 200 (no enumeration)
- [ ] Rate limiter: 6th request within 15min → 429

---

## Module: Pet Profiles (Module 1)

### B. Database Tasks

**Tables needed:**
- `breeds` — reference table
- `pets` — core pet profiles

**Migration: `004_breeds.sql`**
```sql
CREATE TYPE species AS ENUM ('dog', 'cat', 'bird', 'fish', 'rabbit', 'reptile', 'hamster', 'other');
CREATE TYPE gender AS ENUM ('male', 'female');
CREATE TYPE activity_status AS ENUM ('active', 'looking_for_playmates', 'available_for_breeding', 'retired', 'deceased');
CREATE TYPE profile_visibility AS ENUM ('public', 'friends_only', 'private');

CREATE TABLE breeds ( ... ); -- full definition from dbSchema.sql
CREATE UNIQUE INDEX idx_breeds_species_name ON breeds (species, name);
CREATE INDEX idx_breeds_species ON breeds (species);
```

**Migration: `005_pets.sql`**
```sql
CREATE TABLE pets ( ... ); -- full definition from dbSchema.sql
CREATE INDEX idx_pets_owner_id ON pets (owner_id);
CREATE INDEX idx_pets_species ON pets (species);
CREATE INDEX idx_pets_activity_status ON pets (activity_status);
CREATE INDEX idx_pets_location ON pets USING GIST (location);
CREATE INDEX idx_pets_personality ON pets USING GIN (personality_tags);
```

**`supabase/seed.sql` — breeds data:**
- Import from FCI/AKC/TICA public registries
- At minimum seed: top 20 dog breeds, top 15 cat breeds, common birds/rabbits
- Include: `avg_weight_kg`, `avg_lifespan_years`, `size_category`, `common_traits[]`

**RLS Policies:**
```sql
-- Public pets viewable (respects pet's visibility field)
CREATE POLICY "Public pets viewable"
  ON pets FOR SELECT
  USING (visibility = 'public' OR owner_id = auth.uid());

-- Owners manage their own pets
CREATE POLICY "Owners manage own pets"
  ON pets FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());
```

**Triggers:**
```sql
-- Updated_at trigger
CREATE TRIGGER trg_pets_updated_at BEFORE UPDATE ON pets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- pet_count on profiles (from dbSchema.sql)
CREATE TRIGGER trg_pet_count
  AFTER INSERT OR DELETE ON pets
  FOR EACH ROW EXECUTE FUNCTION update_pet_count();
```

---

### C. API Endpoints

Base path: `/api/v1/pets`

#### `POST /pets`
- **Auth**: Required (Bearer)
- **Middleware**: `validate(createPetSchema)`
- **Body**:
  ```typescript
  z.object({
    name: z.string().min(1).max(50),
    species: z.enum(['dog','cat','bird','fish','rabbit','reptile','hamster','other']),
    breed_ids: z.array(z.string().uuid()).max(3).optional(), // max 3 breeds for mixed
    age_years: z.number().int().min(0).max(50).optional(),
    age_months: z.number().int().min(0).max(11).optional(),
    date_of_birth: z.string().date().optional(),
    gender: z.enum(['male', 'female']).optional(),
    weight_kg: z.number().positive().max(200).optional(),
    is_neutered: z.boolean().default(false),
    bio: z.string().max(500).optional(),
    personality_tags: z.array(z.string()).max(10).optional(),
    activity_status: z.enum(['active','looking_for_playmates','available_for_breeding','retired','deceased']).default('active'),
    visibility: z.enum(['public','friends_only','private']).default('public'),
    location: z.object({ lat: z.number(), lng: z.number() }).optional(),
  })
  ```
- **Flow**: `petsController.create` → `petsService.createPet`
  1. Validate `breed_ids` exist in `breeds` table and match the given `species`
  2. Insert into `pets` with `owner_id = req.user.id`
  3. If `location` provided: `ST_MakePoint(lng, lat)::geography`
  4. `pet_count` on `profiles` auto-incremented by trigger
- **Response 201**: Created pet object
- **Errors**: `BREED_NOT_FOUND` (404), `VALIDATION_ERROR` (400)

#### `GET /pets`
- **Auth**: Public (with optional Bearer for seeing friends-only pets)
- **Query params**: `?owner_id=<uuid>` — list pets for a specific owner
- **Flow**: `petsService.getPetsByOwner`
  1. If no auth or target is a different user → filter `visibility = 'public'`
  2. If authed user is the owner → return all (including private)
- **Response 200**: Array of pet summaries

#### `GET /pets/:petId`
- **Auth**: Public (visibility enforced in query)
- **Flow**: `petsService.getPetById`
  1. Fetch pet + resolve `breed_ids` to breed names
  2. Check visibility: if `friends_only` → verify follow relationship
- **Response 200**: Full pet object with resolved breed info
- **Errors**: `PET_NOT_FOUND` (404), `PET_PRIVATE` (403)

#### `PATCH /pets/:petId`
- **Auth**: Required (Bearer, must be owner)
- **Body**: Partial of `createPetSchema` (all fields optional)
- **Flow**: `petsService.updatePet`
  1. Verify `pets.owner_id = req.user.id`
  2. Update provided fields only
- **Response 200**: Updated pet object
- **Errors**: `PET_NOT_FOUND` (404), `FORBIDDEN` (403)

#### `DELETE /pets/:petId`
- **Auth**: Required (Bearer, must be owner)
- **Flow**: `petsService.deletePet`
  1. If `is_deceased = false`: soft delete by setting `is_deceased = true` (memorial mode) or hard delete
  2. Hard delete: cascade on posts/health records? Decision: keep posts, delete pet profile
  3. Trigger auto-decrements `profiles.pet_count`
- **Response 200**: `{ "message": "Pet profile deleted" }`

#### `POST /pets/:petId/photos/upload-url`
- **Auth**: Required (must be owner)
- **Middleware**: `uploadLimiter`
- **Body**: `{ mime_type: 'image/jpeg' | 'image/webp', photo_type: 'profile' | 'gallery' }`
- **Flow**: `petsService.getPhotoUploadUrl`
  1. Verify ownership
  2. Call `generatePresignedUploadUrl('pets', petId, 'photos', mimeType)`
- **Response 200**: `{ upload_url, cdn_url }`

#### `POST /pets/:petId/photos`
- **Auth**: Required (must be owner)
- **Body**: `{ cdn_url, caption? }` — called AFTER direct S3 upload
- **Flow**: `petsService.addPhoto`
  1. Append `{ url: cdn_url, caption, uploaded_at }` to `pets.photos` jsonb array
  2. If `photo_type = 'profile'`: also set `pets.profile_photo_url = cdn_url`
- **Response 200**: Updated photos array

#### `DELETE /pets/:petId/photos/:photoIndex`
- **Auth**: Required (must be owner)
- **Flow**: `petsService.removePhoto`
  1. Remove entry from `pets.photos` jsonb array by index
- **Response 200**: Updated photos array

#### `POST /pets/:petId/video/upload-url`
- **Auth**: Required (must be owner)
- **Body**: `{ mime_type: 'video/mp4' | 'video/quicktime' }`
- **Flow**: `petsService.getVideoUploadUrl`
  1. Call `generatePresignedUploadUrl('pets', petId, 'videos', mimeType)`
- **Response 200**: `{ upload_url, cdn_url }`

#### `GET /pets/breeds`
- **Auth**: Public
- **Query params**: `?species=dog&q=golden` — fuzzy search by name
- **Flow**: `breedsService.searchBreeds`
  1. `SELECT * FROM breeds WHERE species = $1 AND name ILIKE '%' || $2 || '%'`
  2. Or use `pg_trgm` similarity for fuzzy: `WHERE similarity(name, $2) > 0.3`
- **Response 200**: Array of breed objects

#### `GET /pets/breeds/:breedId`
- **Auth**: Public
- **Response 200**: Single breed with all traits

---

### D. Business Logic Tasks

**`src/modules/pets/pets.service.ts`**:

1. **`createPet(ownerId, data)`**:
   - Validate `breed_ids` against `breeds` table — all must exist and match `species`
   - Convert `location: { lat, lng }` to PostGIS point
   - Insert pet, return with resolved breed names

2. **`getPetById(petId, requestingUserId?)`**:
   - Join with `breeds` to resolve `breed_ids` → breed names
   - If `visibility = 'friends_only'`: check `follows` table for follow relationship between requesting user and owner
   - Return `is_deceased` pets as "memorial" — all fields visible but `activity_status` shown as `deceased`

3. **`updatePet(petId, ownerId, data)`**:
   - Validate ownership
   - If `activity_status` changes to `available_for_breeding`:
     - Check `is_neutered = false` (enforce at service layer)
     - Feature flag check: `breeding_mode_enabled`

4. **`getPhotoUploadUrl` / `addPhoto`**:
   - Gallery max: 10 photos per pet (enforce by counting `pets.photos` length)

5. **`generateQRCode(petId)`**:
   - Generate QR pointing to `https://petspot.app/pets/{petId}`
   - Store as image in S3 under `pets/{petId}/qr/{uuid}.png`
   - Update `pets.qr_code_url`

6. **Edge cases**:
   - Deceased pet: `activity_status = 'deceased'` → disable matchmaking queries (filter out in Matchmaking module)
   - Multiple pets per owner: no hard cap, but profile shows all
   - `age_years` and `date_of_birth` can coexist; prefer `date_of_birth` for accuracy

**`src/modules/pets/breeds.service.ts`**:

1. **`searchBreeds(species, query)`**:
   - Fuzzy search using `pg_trgm` `similarity()` or `ILIKE`
   - Return breeds sorted by similarity score

2. **`getBreedById(breedId)`**:
   - Direct lookup from `breeds` table

---

### E. Integration Points

- **Matchmaking**: Queries `pets` by location, personality_tags, species, breed_ids, activity_status
- **Social Feed**: Posts are optionally linked to `pets.id` via `posts.pet_id`
- **Health Records (Phase 3)**: All health tables reference `pets.id`
- **Lost & Found (Phase 3)**: `missing_reports.pet_id` and `found_reports` reference pets
- **S3 paths**: `pets/{petId}/photos/`, `pets/{petId}/videos/`, `pets/{petId}/qr/`
- **Notifications emitted**: None directly — but profile changes may affect matchmaking suggestions

---

### F. Testing Checklist

**Unit tests:**
- [ ] `createPet` — validates breed/species mismatch returns error
- [ ] `updatePet` — ownership check prevents other users from editing
- [ ] `getPetById` — visibility `friends_only` blocks non-followers
- [ ] `addPhoto` — enforces 10-photo limit
- [ ] `getPetsByOwner` — private pets hidden for non-owners

**Integration tests:**
- [ ] `POST /pets` → 201 with correct pet shape
- [ ] `GET /pets/:petId` → 200 for public pet; 403 for private pet (non-owner)
- [ ] `PATCH /pets/:petId` → 200 for owner; 403 for non-owner
- [ ] `GET /pets/breeds?species=dog&q=golden` → returns matching breeds
- [ ] `POST /pets/:petId/photos/upload-url` → returns valid S3 presigned URL

---

## Module: Social Feed (Module 6)

### B. Database Tasks

**Tables needed:**
- `posts`, `stories`, `comments`, `post_likes`, `post_saves`
- `communities`, `community_members`, `community_posts`
- `challenges`, `challenge_submissions`
- `follows`, `blocks` (social graph)

**Migration: `006_social_graph.sql`**
```sql
CREATE TABLE follows ( ... );
CREATE TABLE blocks ( ... );
-- Triggers for follow counts (from dbSchema.sql triggers section)
CREATE TRIGGER trg_follow_counts AFTER INSERT OR DELETE ON follows ...
```

**Migration: `007_posts.sql`**
```sql
CREATE TYPE content_type AS ENUM ('photo', 'video', 'carousel', 'text');
CREATE TYPE reaction_type AS ENUM ('paw', 'heart', 'laugh', 'wow');

CREATE TABLE posts ( ... );
CREATE TABLE stories ( ... );
CREATE TABLE comments ( ... );
CREATE TABLE post_likes ( ... );
CREATE TABLE post_saves ( ... );
-- All indexes from dbSchema.sql
```

**Migration: `008_communities.sql`**
```sql
CREATE TABLE communities ( ... );
CREATE TABLE community_members ( ... );
CREATE TABLE community_posts ( ... );
CREATE TABLE challenges ( ... );
CREATE TABLE challenge_submissions ( ... );
-- All indexes
```

**RLS Policies:**
```sql
-- Posts: public posts visible to all; author can see own hidden posts
CREATE POLICY "Posts visible to authenticated users"
  ON posts FOR SELECT
  USING (NOT is_hidden OR author_id = auth.uid());

-- Posts: only author can insert/update/delete
CREATE POLICY "Authors manage own posts"
  ON posts FOR ALL
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- post_likes: user can see all likes; only self can insert own like
CREATE POLICY "Users manage own likes"
  ON post_likes FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Stories: everyone can read non-expired stories; only author inserts
CREATE POLICY "Stories viewable"
  ON stories FOR SELECT USING (expires_at > now());

-- follows: visible to all
CREATE POLICY "Follows are public"
  ON follows FOR SELECT USING (true);

-- blocks: user can see own blocks
CREATE POLICY "Users see own blocks"
  ON blocks FOR SELECT USING (blocker_id = auth.uid());
```

**Triggers:**
```sql
-- Follow/unfollow → update followers_count + following_count on profiles (already in dbSchema.sql)
CREATE TRIGGER trg_follow_counts AFTER INSERT OR DELETE ON follows ...

-- Like insert/delete → update posts.like_count (add this trigger):
CREATE OR REPLACE FUNCTION update_post_like_count() RETURNS TRIGGER ...
CREATE TRIGGER trg_post_like_count AFTER INSERT OR DELETE ON post_likes ...

-- Comment insert/delete → update posts.comment_count (add this trigger):
CREATE OR REPLACE FUNCTION update_post_comment_count() RETURNS TRIGGER ...
CREATE TRIGGER trg_post_comment_count AFTER INSERT OR DELETE ON comments ...
```

---

### C. API Endpoints

Base path: `/api/v1/social`

#### `GET /social/feed`
- **Auth**: Required (Bearer)
- **Query**: `?cursor=<timestamp>&limit=20&type=for_you|following`
- **Flow**: `socialController.getFeed` → `postsService.getFeed`
  - **`for_you`** feed: Posts from followed accounts + algorithmically recommended posts
    - Algorithm (MVP): `SELECT * FROM posts WHERE author_id IN (following list) AND NOT is_hidden ORDER BY created_at DESC` — chronological fan-out on read
    - Exclude posts from blocked users (`blocker_id = req.user.id OR blocked_id = req.user.id`)
  - **`following`** feed: Pure chronological from followed accounts
  - Cursor-based pagination using `created_at`
- **Response 200**: `{ data: Post[], meta: { cursor, hasMore } }`

#### `POST /social/posts`
- **Auth**: Required
- **Middleware**: `validate(createPostSchema)`, `apiLimiter`
- **Body**:
  ```typescript
  z.object({
    content_type: z.enum(['photo','video','carousel','text']),
    media_urls: z.array(z.string().url()).max(10).optional(),
    caption: z.string().max(2200).optional(),
    location: z.string().max(100).optional(),
    hashtags: z.array(z.string()).max(30).optional(), // extracted from caption at service layer
    pet_id: z.string().uuid().optional(),
    mentioned_user_ids: z.array(z.string().uuid()).max(20).optional(),
  })
  ```
- **Flow**: `postsService.createPost`
  1. Extract hashtags from `caption` (regex: `#\w+`) → merge with explicit `hashtags`
  2. If `pet_id` provided → verify pet belongs to `req.user.id`
  3. If `mentioned_user_ids` → verify users exist (batch lookup)
  4. Insert into `posts`
  5. Emit notifications for mentioned users
- **Response 201**: Created post object
- **Errors**: `PET_NOT_OWNED` (403), `VALIDATION_ERROR` (400)

#### `POST /social/posts/upload-url`
- **Auth**: Required
- **Middleware**: `uploadLimiter`
- **Body**: `{ mime_type, post_id? }` — `post_id` optional for pre-upload before post creation
- **Flow**: `postsService.getMediaUploadUrl`
  1. Generate temp UUID as `postId` if not provided
  2. Call `generatePresignedUploadUrl('posts', postId, 'media', mimeType)`
- **Response 200**: `{ upload_url, cdn_url, post_id }`

#### `GET /social/posts/:postId`
- **Auth**: Public (authed to see likes/save state for current user)
- **Flow**: `postsService.getPostById`
  1. Fetch post
  2. If authed: also check `post_likes` (did user like this?), `post_saves` (did user save this?)
  3. Resolve author profile (display_name, avatar_url)
- **Response 200**: Post with `{ is_liked, is_saved }` fields for authed users

#### `PATCH /social/posts/:postId`
- **Auth**: Required (must be author)
- **Body**: `{ caption?, hashtags?, location? }` — media URLs cannot be edited after post
- **Flow**: `postsService.updatePost`
- **Response 200**: Updated post

#### `DELETE /social/posts/:postId`
- **Auth**: Required (must be author OR moderator role)
- **Flow**: `postsService.deletePost`
  1. Author: hard delete post and cascade to comments, likes, saves
  2. Moderator: set `is_hidden = true` (content moderation soft delete)
- **Response 200**: `{ "message": "Post deleted" }`

#### `POST /social/posts/:postId/like`
- **Auth**: Required
- **Body**: `{ reaction: 'paw' | 'heart' | 'laugh' | 'wow' }` (default: `paw`)
- **Flow**: `postsService.likePost`
  1. Upsert into `post_likes` (unique constraint on user_id + post_id handles duplicates)
  2. Trigger updates `posts.like_count`
  3. Emit notification to post author (if not self-like)
- **Response 200**: `{ like_count }`
- **Errors**: `POST_NOT_FOUND` (404)

#### `DELETE /social/posts/:postId/like`
- **Auth**: Required
- **Flow**: `postsService.unlikePost`
  1. Delete from `post_likes`
  2. Trigger decrements `posts.like_count`
- **Response 200**: `{ like_count }`

#### `POST /social/posts/:postId/save`
- **Auth**: Required
- **Body**: `{ collection_name?: string }` (default: `'Saved'`)
- **Flow**: Upsert into `post_saves`
- **Response 200**: `{ "message": "Post saved" }`

#### `DELETE /social/posts/:postId/save`
- **Auth**: Required
- **Flow**: Delete from `post_saves`
- **Response 200**: `{ "message": "Post unsaved" }`

#### `GET /social/posts/:postId/comments`
- **Auth**: Public
- **Query**: `?cursor=<timestamp>&limit=20`
- **Flow**: `commentsService.getComments`
  1. Fetch top-level comments (`parent_comment_id IS NULL`) + their replies
  2. Cursor-based pagination
- **Response 200**: `{ data: Comment[], meta: { cursor, hasMore } }`

#### `POST /social/posts/:postId/comments`
- **Auth**: Required
- **Body**:
  ```typescript
  z.object({
    body: z.string().min(1).max(2200),
    parent_comment_id: z.string().uuid().optional(), // for replies
    mentioned_user_ids: z.array(z.string().uuid()).optional(),
  })
  ```
- **Flow**: `commentsService.createComment`
  1. If `parent_comment_id` provided → validate it belongs to this post and is not itself a reply (enforce max depth = 1)
  2. Insert comment
  3. Trigger updates `posts.comment_count`
  4. Emit notification to post author (and parent comment author if reply)
- **Response 201**: Created comment

#### `DELETE /social/posts/:postId/comments/:commentId`
- **Auth**: Required (must be author OR moderator)
- **Response 200**: `{ "message": "Comment deleted" }`

#### `POST /social/stories`
- **Auth**: Required
- **Body**: `{ media_url, media_type: 'image' | 'video' }`
- **Flow**: `storiesService.createStory`
  1. Set `expires_at = now() + 24 hours`
  2. Insert into `stories`
- **Response 201**: Story object

#### `GET /social/stories`
- **Auth**: Required
- **Flow**: `storiesService.getFollowedStories`
  1. Fetch active stories from accounts the user follows
  2. Group by author
  3. Filter `expires_at > now()`
- **Response 200**: `{ data: { author: Profile, stories: Story[] }[] }` — grouped by author

#### `POST /social/stories/:storyId/react`
- **Auth**: Required
- **Body**: `{ reaction: 'paw' | 'heart' | 'laugh' | 'wow' }`
- **Flow**: `storiesService.reactToStory`
  1. Append `{ user_id, reaction, created_at }` to `stories.reactions` jsonb
- **Response 200**: `{ "message": "Reaction added" }`

#### `POST /social/follow/:userId`
- **Auth**: Required
- **Flow**: `socialService.followUser`
  1. Prevent self-follow (DB constraint also enforces)
  2. Check target is not blocked
  3. Insert into `follows`
  4. Trigger updates follow counts
  5. Emit follow notification
- **Response 200**: `{ followers_count }`

#### `DELETE /social/follow/:userId`
- **Auth**: Required
- **Flow**: `socialService.unfollowUser`
  1. Delete from `follows`
  2. Trigger decrements counts
- **Response 200**: `{ followers_count }`

#### `POST /social/block/:userId`
- **Auth**: Required
- **Flow**: `socialService.blockUser`
  1. Insert into `blocks`
  2. Also remove any follow relationships between the two users
- **Response 200**: `{ "message": "User blocked" }`

#### `DELETE /social/block/:userId`
- **Auth**: Required
- **Flow**: `socialService.unblockUser`
- **Response 200**: `{ "message": "User unblocked" }`

#### `GET /social/explore`
- **Auth**: Public (auth optional)
- **Query**: `?q=<hashtag>&type=trending|recent`
- **Flow**: `postsService.getExploreFeed`
  1. Trending: Posts sorted by `like_count DESC + comment_count DESC` in last 24h
  2. Hashtag search: `WHERE hashtags @> ARRAY[$1]`
- **Response 200**: Post array

#### `GET /social/communities`
- **Auth**: Public
- **Query**: `?species=dog&q=<name>&limit=20`
- **Response 200**: Community summaries with `member_count`

#### `POST /social/communities`
- **Auth**: Required
- **Body**: `{ name, description?, species_tag?, breed_tag?, topic?, is_private? }`
- **Flow**: `communitiesService.createCommunity`
  1. Insert community with `admin_ids = [req.user.id]`
  2. Auto-add creator to `community_members`
- **Response 201**: Community object

#### `POST /social/communities/:communityId/join`
- **Auth**: Required
- **Flow**: `communitiesService.joinCommunity`
  1. If `is_private`: create join request (future feature) — for MVP, allow open join
  2. Insert into `community_members`
  3. Increment `communities.member_count`
- **Response 200**: `{ "message": "Joined community" }`

#### `GET /social/communities/:communityId/posts`
- **Auth**: Required (must be member for private communities)
- **Query**: `?cursor=<timestamp>&limit=20`
- **Flow**: `communitiesService.getCommunityPosts`
- **Response 200**: Community posts array (pinned first, then chronological)

#### `POST /social/communities/:communityId/posts`
- **Auth**: Required (must be member)
- **Body**: `{ content?, media_urls? }`
- **Flow**: `communitiesService.createCommunityPost`
- **Response 201**: Community post

---

### D. Business Logic Tasks

**`src/modules/social/posts.service.ts`**:

1. **Feed assembly (`getFeed`)**:
   - Fan-out on read: query follows → fetch posts from those users → sort + paginate
   - Exclude posts from blocked users (check `blocks` table bidirectionally)
   - Use Redis to cache assembled feed pages for 60 seconds (keyed by `user:{userId}:feed:page:{cursor}`)

2. **Hashtag extraction**: Regex `/#(\w+)/g` on caption. Deduplicate. Normalize to lowercase. Store in `posts.hashtags`.

3. **Mention notifications**: After post creation, for each `mentioned_user_ids`, insert notification row and send FCM push.

4. **`deletePost` authorization**: Check `req.user.roles.includes('moderator')` OR `req.user.id === post.author_id`.

**`src/modules/social/stories.service.ts`**:

1. **Story cleanup**: Background job (`storyCleanup.job.ts`) runs hourly: `DELETE FROM stories WHERE expires_at < now()`. Also deletes S3 objects to avoid orphaned media.

2. **Story views**: Increment `stories.view_count` when a story is fetched.

**`src/modules/social/comments.service.ts`**:

1. **Max depth enforcement**: If `parent_comment_id` points to a comment that itself has a `parent_comment_id` → reject with `MAX_COMMENT_DEPTH_EXCEEDED`.

**Background jobs tied to Social Feed:**
- `storyCleanup.job.ts` — hourly: delete expired stories from DB and S3
- `trendingHashtags.job.ts` — every 30 min: aggregate `hashtags` from recent posts → store sorted set in Redis

---

### E. Integration Points

- **Matchmaking**: Can share posts to matched user's feed via messaging (link card)
- **Notifications module**: `like`, `comment`, `follow`, `mention` actions emit notifications
- **S3 paths**: `posts/{postId}/media/`, `stories/{userId}/{uuid}.{ext}`
- **Redis**: Feed cache (`user:{userId}:feed:*`), trending hashtags sorted set

---

### F. Testing Checklist

**Unit tests:**
- [ ] Hashtag extraction from caption works correctly
- [ ] Feed excludes blocked users bidirectionally
- [ ] Comment depth enforcement (reply to reply rejected)
- [ ] Story expiry set to exactly 24h from creation
- [ ] `getFeed` uses cursor correctly for pagination

**Integration tests:**
- [ ] `POST /social/posts` → 201 + hashtags extracted
- [ ] `GET /social/feed` → 200 with cursor pagination
- [ ] `POST /social/posts/:id/like` → like_count incremented; 2nd call updates reaction
- [ ] `POST /social/follow/:userId` → 200; follow counts updated on both users
- [ ] `DELETE /social/posts/:id` → moderator can hide; author can delete
- [ ] `GET /social/stories` → only shows active stories from followed users

---

## Module: Matchmaking (Module 2)

### B. Database Tasks

**Tables needed:**
- `swipes`, `matches`, `playdates`, `breeding_inquiries`

**Migration: `009_matchmaking.sql`**
```sql
CREATE TYPE match_type AS ENUM ('playdate', 'breeding');
CREATE TYPE match_status AS ENUM ('pending', 'matched', 'unmatched');
CREATE TYPE swipe_direction AS ENUM ('right', 'left');
CREATE TYPE playdate_status AS ENUM ('proposed', 'confirmed', 'completed', 'cancelled');
CREATE TYPE breeding_inquiry_status AS ENUM ('pending', 'accepted', 'declined');

CREATE TABLE swipes ( ... );
CREATE TABLE matches ( ... ); -- NOTE: thread_id FK added after threads table created
CREATE TABLE playdates ( ... );
CREATE TABLE breeding_inquiries ( ... );
-- All indexes from dbSchema.sql
```

**RLS Policies:**
```sql
-- Swipes: users see only swipes made by their own pets
CREATE POLICY "Users see own swipes"
  ON swipes FOR SELECT
  USING (
    swiper_pet_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
  );

CREATE POLICY "Users insert own swipes"
  ON swipes FOR INSERT
  WITH CHECK (
    swiper_pet_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
  );

-- Matches: both pet owners can see their matches
CREATE POLICY "Match participants see their matches"
  ON matches FOR SELECT
  USING (
    pet_a_id IN (SELECT id FROM pets WHERE owner_id = auth.uid()) OR
    pet_b_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
  );

-- Playdates: visible to both match participants
CREATE POLICY "Playdate participants see playdates"
  ON playdates FOR SELECT
  USING (
    match_id IN (
      SELECT id FROM matches
      WHERE pet_a_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
         OR pet_b_id IN (SELECT id FROM pets WHERE owner_id = auth.uid())
    )
  );
```

---

### C. API Endpoints

Base path: `/api/v1/matchmaking`

#### `GET /matchmaking/discover`
- **Auth**: Required
- **Query**:
  ```typescript
  z.object({
    pet_id: z.string().uuid(),       // which of user's pets is swiping
    lat: z.number(),
    lng: z.number(),
    radius_km: z.number().min(1).max(100).default(20),
    species: z.enum([...]).optional(),
    match_type: z.enum(['playdate','breeding']).default('playdate'),
    gender: z.enum(['male','female']).optional(),
    min_age_years: z.number().optional(),
    max_age_years: z.number().optional(),
    personality_tags: z.array(z.string()).optional(),
    limit: z.number().default(20),
    cursor: z.string().optional(),
  })
  ```
- **Flow**: `matchmakingService.discoverPets`
  1. Verify `pet_id` belongs to `req.user.id`
  2. PostGIS radius query: `SELECT * FROM pets WHERE ST_DWithin(location, ST_MakePoint($lng, $lat)::geography, $radius_km * 1000)`
  3. Exclude: own pets, already-swiped pets, deceased pets, blocked users' pets
  4. If `match_type = 'breeding'`: additionally filter `activity_status = 'available_for_breeding'`, check feature flag `breeding_mode_enabled`
  5. Apply personality/species/breed filters
  6. Sort by compatibility score (precomputed) then by distance
  7. Return with pagination cursor
- **Response 200**: `{ data: Pet[], meta: { cursor, hasMore } }`
- **Middleware**: `apiLimiter`

#### `GET /matchmaking/discover/map`
- **Auth**: Required
- **Query**: Same filters as `/discover` but no pagination (returns all in radius for map view)
- **Flow**: `matchmakingService.discoverPetsForMap`
  1. Same query as above but returns `{ id, name, profile_photo_url, location: { lat, lng }, species }` summaries only
  2. Cap at 200 results for map performance
- **Response 200**: Array of pet location summaries

#### `POST /matchmaking/swipe`
- **Auth**: Required
- **Middleware**: `validate(swipeSchema)`, `apiLimiter`
- **Body**:
  ```typescript
  z.object({
    swiper_pet_id: z.string().uuid(),
    swiped_pet_id: z.string().uuid(),
    direction: z.enum(['right', 'left']),
    match_type: z.enum(['playdate', 'breeding']),
  })
  ```
- **Flow**: `swipesService.recordSwipe`
  1. Verify `swiper_pet_id` belongs to `req.user.id`
  2. Verify `swiped_pet_id` is not own pet (also enforced by DB constraint)
  3. Insert swipe (unique constraint prevents duplicates)
  4. If `direction = 'right'`: check for mutual right-swipe:
     ```sql
     SELECT * FROM swipes
     WHERE swiper_pet_id = $swiped_pet_id
       AND swiped_pet_id = $swiper_pet_id
       AND direction = 'right'
     ```
  5. If mutual match found:
     - Create entry in `matches` table (canonical ordering: smaller UUID = `pet_a_id`)
     - Create messaging `thread` with `context_type = 'match'`, `context_id = match.id`
     - Update `matches.thread_id`
     - Send FCM push to both owners: "You matched! 🐾"
     - Insert notification rows for both
- **Response 200**:
  ```json
  {
    "data": {
      "swipe_recorded": true,
      "is_match": true | false,
      "match": { "id", "thread_id" } | null
    }
  }
  ```

#### `GET /matchmaking/matches`
- **Auth**: Required
- **Query**: `?pet_id=<uuid>&status=matched|unmatched&cursor=<ts>&limit=20`
- **Flow**: `matchmakingService.getMatches`
  1. Get all matches where `pet_a_id` or `pet_b_id` is one of user's pets
  2. Optionally filter by status
  3. Join with the other pet's profile + owner profile
- **Response 200**: Array of match objects with both pet profiles

#### `GET /matchmaking/matches/:matchId`
- **Auth**: Required (must be participant)
- **Response 200**: Full match object with both pets, thread_id, compatibility_score

#### `DELETE /matchmaking/matches/:matchId`
- **Auth**: Required (must be participant)
- **Flow**: `matchmakingService.unmatch`
  1. Set `matches.status = 'unmatched'`, `unmatched_at = now()`
  2. Archive the associated thread (`thread_settings.is_archived = true` for both participants)
- **Response 200**: `{ "message": "Unmatched successfully" }`

#### `POST /matchmaking/matches/:matchId/playdates`
- **Auth**: Required (must be match participant)
- **Body**:
  ```typescript
  z.object({
    date_time: z.string().datetime(),
    location_name: z.string().max(200).optional(),
    location: z.object({ lat: z.number(), lng: z.number() }).optional(),
    notes: z.string().max(500).optional(),
  })
  ```
- **Flow**: `playdatesService.proposePlaydate`
  1. Verify user is a participant in the match
  2. Verify `date_time` is in the future
  3. Insert into `playdates` with `proposed_by = req.user.id, status = 'proposed'`
  4. Send FCM push to other participant
- **Response 201**: Playdate object

#### `PATCH /matchmaking/playdates/:playdateId`
- **Auth**: Required (must be participant — but NOT the proposer for confirming)
- **Body**: `{ status: 'confirmed' | 'cancelled' }` or full update for proposer
- **Flow**: `playdatesService.updatePlaydate`
  1. `status = 'confirmed'`: only the non-proposing participant can confirm
  2. `status = 'cancelled'`: either participant can cancel
  3. Send push notification on status change
- **Response 200**: Updated playdate

#### `POST /matchmaking/playdates/:playdateId/rate`
- **Auth**: Required (must be participant)
- **Body**: `{ rating: 1 | 2 | 3 | 4 | 5 }`
- **Flow**: `playdatesService.ratePlaydate`
  1. Verify `playdate.status = 'completed'`
  2. Determine if user is `pet_a` owner or `pet_b` owner → update `rating_a` or `rating_b`
- **Response 200**: `{ rating_submitted: true }`

#### `POST /matchmaking/breeding-inquiries`
- **Auth**: Required
- **Middleware**: Feature flag check `breeding_mode_enabled`
- **Body**:
  ```typescript
  z.object({
    match_id: z.string().uuid(),
    message: z.string().max(1000).optional(),
    health_cert_url: z.string().url().optional(),
    pedigree_info: z.object({ ... }).optional(),
  })
  ```
- **Flow**: `breedingService.createInquiry` (part of `matchmaking.service.ts` or separate)
  1. Verify user is match participant
  2. Verify match type is `'breeding'`
  3. Insert `breeding_inquiries` row
  4. Send push to other participant
- **Response 201**: Inquiry object

---

### D. Business Logic Tasks

**`src/modules/matchmaking/compatibility.service.ts`**:

1. **`computeCompatibilityScore(petA, petB)`**:
   - Shared `personality_tags`: +0.1 per shared tag (max 0.5)
   - Species match (same species for playdates preferred): +0.2 if same species
   - Size compatibility (e.g., giant + tiny = lower score): computed from breed `size_category`
   - Gender for breeding: opposite gender required → +0.3 if applicable
   - Neutered pets: reduce breeding score to 0 if neutered
   - Output: float 0.0–1.0
   - Cache in `matches.compatibility_score` after match creation

2. **`refreshCompatibilityScores()`** (background job `compatibilityRefresh.job.ts`):
   - Nightly: recompute scores for all active matches where a pet profile was updated in last 24h

**`src/modules/matchmaking/swipes.service.ts`**:
- Mutual match detection must be atomic (use a DB transaction or Supabase RPC function to prevent race conditions)

**`src/modules/matchmaking/playdates.service.ts`**:
- `playdateReminder.job.ts`: Every 15 min, query `WHERE date_time BETWEEN now() + 50min AND now() + 70min AND status = 'confirmed' AND NOT reminder_sent` → send FCM → set `reminder_sent = true`

---

### E. Integration Points

- **Messaging**: On match → auto-create thread; `thread_id` stored in `matches`
- **Notifications**: Match event, playdate proposal, playdate reminder, breeding inquiry
- **Pets module**: Reads pet profiles, personality_tags, location for discovery
- **S3**: `health/{petId}/documents/` for breeding health certificates
- **Redis**: Cache compatibility scores per pet pair

---

### F. Testing Checklist

**Unit tests:**
- [ ] `computeCompatibilityScore` — shared tags correctly weighted
- [ ] `recordSwipe` — mutual right-swipe creates match
- [ ] `recordSwipe` — same pet cannot swipe twice (unique constraint)
- [ ] `discoverPets` — excludes blocked users' pets
- [ ] `discoverPets` — excludes already-swiped pets
- [ ] `unmatch` — archives thread for both participants

**Integration tests:**
- [ ] `GET /matchmaking/discover` — respects radius filter
- [ ] `POST /matchmaking/swipe` — right swipe + mutual = 201 with match object
- [ ] `POST /matchmaking/swipe` — left swipe = 200 without match
- [ ] `POST /matchmaking/matches/:id/playdates` → 201 playdate
- [ ] `PATCH /matchmaking/playdates/:id` → only non-proposer can confirm

---

## Module: Messaging (Module 8)

### B. Database Tasks

**Tables needed:**
- `threads`, `messages`, `thread_settings`
- Note: `threads` table must exist before `matches.thread_id` FK constraint is added

**Migration: `010_messaging.sql`**
```sql
CREATE TYPE thread_type AS ENUM ('direct', 'group');
CREATE TYPE thread_context AS ENUM ('match', 'booking', 'marketplace', 'general');
CREATE TYPE message_type AS ENUM ('text', 'image', 'voice', 'location', 'playdate_card', 'product_card');

CREATE TABLE threads ( ... );
CREATE TABLE messages ( ... );
CREATE TABLE thread_settings ( ... );
-- All indexes from dbSchema.sql

-- Deferred FK: add thread_id back to matches
ALTER TABLE matches ADD CONSTRAINT fk_matches_thread
  FOREIGN KEY (thread_id) REFERENCES threads(id) ON DELETE SET NULL;
```

**RLS Policies:**
```sql
-- Threads: visible only to participants
CREATE POLICY "Thread participants see threads"
  ON threads FOR SELECT
  USING (auth.uid() = ANY(participants));

-- Threads: participants can update (e.g., group name/photo)
CREATE POLICY "Thread participants update threads"
  ON threads FOR UPDATE
  USING (auth.uid() = ANY(participants));

-- Messages: visible only to thread participants
CREATE POLICY "Thread participants see messages"
  ON messages FOR SELECT
  USING (
    thread_id IN (
      SELECT id FROM threads WHERE auth.uid() = ANY(participants)
    )
  );

-- Messages: participant can insert
CREATE POLICY "Thread participants send messages"
  ON messages FOR INSERT
  WITH CHECK (
    thread_id IN (
      SELECT id FROM threads WHERE auth.uid() = ANY(participants)
    ) AND sender_id = auth.uid()
  );

-- thread_settings: user manages own settings
CREATE POLICY "Users manage own thread settings"
  ON thread_settings FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
```

**Triggers:**
```sql
-- After message insert: update threads.last_message_preview, last_message_at
CREATE OR REPLACE FUNCTION update_thread_last_message() RETURNS TRIGGER ...
CREATE TRIGGER trg_thread_last_message AFTER INSERT ON messages ...

-- After message insert: increment thread_settings.unread_count for all participants except sender
CREATE OR REPLACE FUNCTION increment_unread_counts() RETURNS TRIGGER ...
CREATE TRIGGER trg_unread_count AFTER INSERT ON messages ...
```

---

### C. API Endpoints

Base path: `/api/v1/messaging`

#### `GET /messaging/threads`
- **Auth**: Required
- **Query**: `?cursor=<ts>&limit=20&filter=all|active|archived`
- **Flow**: `messagingService.getThreads`
  1. Find all threads where `auth.uid() = ANY(participants)`
  2. Join with `thread_settings` for this user (muted, pinned, archived, unread_count)
  3. Sort: pinned first, then by `last_message_at DESC`
  4. Exclude archived unless `filter=archived`
- **Response 200**: `{ data: Thread[], meta: { cursor, hasMore } }`
  Each thread includes: `last_message_preview`, `last_message_at`, `unread_count`, `is_muted`, `is_pinned`, other participant's profile

#### `POST /messaging/threads`
- **Auth**: Required
- **Body**:
  ```typescript
  z.object({
    participant_ids: z.array(z.string().uuid()).min(1).max(49),
    type: z.enum(['direct', 'group']).default('direct'),
    context_type: z.enum(['match','booking','marketplace','general']).optional(),
    context_id: z.string().uuid().optional(),
    group_name: z.string().max(50).optional(), // required if type='group'
    initial_message: z.string().max(5000).optional(),
  })
  ```
- **Flow**: `messagingService.createThread`
  1. For `direct`: check if a direct thread already exists between these two users — return existing if so
  2. Validate participants are not blocked by `req.user`
  3. Insert `threads` with `participants = [req.user.id, ...participant_ids]`
  4. Auto-create `thread_settings` rows for all participants
  5. If `initial_message` provided: insert first message
- **Response 201**: Thread object

#### `GET /messaging/threads/:threadId`
- **Auth**: Required (must be participant)
- **Flow**: `messagingService.getThreadById`
  1. Verify participation
  2. Resolve other participants' profiles
  3. Include `context_card` if `context_type` is set (fetch match/booking/order summary)
- **Response 200**: Full thread object

#### `GET /messaging/threads/:threadId/messages`
- **Auth**: Required (must be participant)
- **Query**: `?cursor=<message_id>&limit=50&direction=before|after`
- **Flow**: `messagingService.getMessages`
  1. Cursor-based pagination (message ID based, not timestamp — for infinite scroll)
  2. Mark messages as delivered: update `delivered_to` for current user
  3. Mark recent messages as read: update `read_by` for current user + reset `thread_settings.unread_count`
- **Response 200**: `{ data: Message[], meta: { cursor, hasMore } }`

#### `POST /messaging/threads/:threadId/messages`
- **Auth**: Required (must be participant)
- **Middleware**: `validate(sendMessageSchema)`, `apiLimiter`
- **Body**:
  ```typescript
  z.object({
    type: z.enum(['text','image','voice','location','playdate_card','product_card']),
    content: z.string().max(5000).optional(),      // for text messages
    media_url: z.string().url().optional(),         // for image/voice (S3 URL after upload)
    location_data: z.object({ lat, lng, name }).optional(),
    shared_entity: z.object({ type, id, title, thumbnail_url }).optional(),
  }).refine(/* ensure content or media_url or location_data present based on type */)
  ```
- **Flow**: `messagingService.sendMessage`
  1. Check blocked status (if blocked, throw `USER_BLOCKED`)
  2. Check if user has keyword violations (check content against `blocked_keywords` table)
  3. Insert message
  4. Triggers auto-update `threads.last_message_preview/at` and `thread_settings.unread_count`
  5. Send FCM push to non-muted participants
  6. **Supabase Realtime**: Message is broadcast to `thread:{threadId}` channel automatically (Realtime subscribes to DB inserts)
- **Response 201**: Message object

#### `POST /messaging/threads/:threadId/messages/upload-url`
- **Auth**: Required (must be participant)
- **Middleware**: `uploadLimiter`
- **Body**: `{ mime_type, file_type: 'image' | 'voice' }`
- **Flow**: `messagingService.getMediaUploadUrl`
  1. `generatePresignedUploadUrl('messaging', threadId, file_type, mimeType)`
- **Response 200**: `{ upload_url, cdn_url }`

#### `PATCH /messaging/threads/:threadId/messages/:messageId/read`
- **Auth**: Required (must be participant)
- **Flow**: `messagingService.markAsRead`
  1. Append `{ user_id: req.user.id, read_at: now() }` to `messages.read_by` jsonb
  2. Reset `thread_settings.unread_count = 0` for this user
  3. Broadcast read receipt to `thread:{threadId}` Realtime channel
- **Response 200**: `{ "message": "Marked as read" }`

#### `DELETE /messaging/threads/:threadId/messages/:messageId`
- **Auth**: Required (must be sender)
- **Flow**: `messagingService.deleteMessage`
  1. Set `messages.is_deleted = true`
  2. Clear `content`, `media_url` (prevent retrieval of content)
  3. Do NOT physically delete — preserves read receipt history and thread structure
- **Response 200**: `{ "message": "Message deleted" }`

#### `PATCH /messaging/threads/:threadId/settings`
- **Auth**: Required (must be participant)
- **Body**: `{ is_muted?, is_pinned?, is_archived? }`
- **Flow**: `messagingService.updateThreadSettings`
  1. Upsert `thread_settings` for this user + thread
- **Response 200**: Updated settings

#### `POST /messaging/threads/:threadId/members` (Group chats)
- **Auth**: Required (must be group admin)
- **Body**: `{ user_ids: string[] }`
- **Flow**: `messagingService.addGroupMembers`
  1. Verify group thread + admin role
  2. Check total member count ≤ 50
  3. Append to `threads.participants`, create `thread_settings` rows
- **Response 200**: Updated thread

#### `DELETE /messaging/threads/:threadId/members/:userId` (Group chats)
- **Auth**: Required (must be group admin OR self-removal)
- **Flow**: `messagingService.removeGroupMember`
- **Response 200**: Updated thread

---

### D. Business Logic Tasks

**`src/modules/messaging/messaging.service.ts`**:

1. **Real-time delivery strategy**:
   - Use **Supabase Realtime** for WebSocket delivery — client SDK subscribes to `postgres_changes` on `messages` table filtered by `thread_id`
   - The backend only needs to INSERT the message; Supabase Realtime broadcasts automatically
   - FCM push is sent server-side as fallback for when user is offline (app backgrounded)

2. **Offline message delivery**:
   - All messages persisted in DB — nothing is lost
   - On app open, client fetches messages with `cursor` from `last_read_at`
   - FCM push notification wakes the app / shows notification badge

3. **Keyword filtering**:
   - Load `blocked_keywords` from DB (or Redis cache updated every 5 min)
   - Simple substring search on `content` — reject message with `MESSAGE_KEYWORD_BLOCKED`
   - Do NOT reveal which keyword matched (anti-abuse)

4. **Thread deduplication** (for direct threads):
   - Before creating a new direct thread, query: `SELECT * FROM threads WHERE type = 'direct' AND participants @> ARRAY[$userId1, $userId2]::uuid[] AND array_length(participants, 1) = 2`
   - If exists → return existing thread

5. **FCM push for messages**:
   - Payload: `{ title: sender.display_name, body: messagePreview, data: { thread_id, type: 'message' } }`
   - Respect `thread_settings.is_muted` — skip push if muted
   - Batch: if user gets >3 messages in 60s, collapse into "X new messages from Y"

6. **Edge cases**:
   - User blocks another mid-conversation: existing thread archived, new messages blocked
   - Deleted message: content replaced with `"This message was deleted"` at display layer
   - Group chat max 50 members: enforced at service layer

---

### E. Integration Points

- **Matchmaking**: Auto-creates thread on match via `matchmakingService` calling `messagingService.createThread`
- **Services/Booking (Phase 2)**: Thread created on booking confirmation with `context_type = 'booking'`
- **Marketplace (Phase 2)**: Thread created on purchase inquiry with `context_type = 'marketplace'`
- **Notifications**: FCM push for every new message (unless muted)
- **S3 paths**: `messaging/{threadId}/{uuid}.{ext}`, `messaging/{threadId}/voice/{uuid}.ogg`
- **Supabase Realtime**: Subscribe to `messages` table changes for live delivery

---

### F. Testing Checklist

**Unit tests:**
- [ ] `createThread` — deduplicates direct threads (returns existing)
- [ ] `sendMessage` — blocked user cannot send
- [ ] `sendMessage` — keyword-filtered content rejected
- [ ] `getMessages` — cursor pagination works correctly
- [ ] `updateThreadSettings` — muted thread skips FCM push

**Integration tests:**
- [ ] `POST /messaging/threads` → 201, existing direct thread returned on duplicate
- [ ] `POST /messaging/threads/:id/messages` → 201 text message
- [ ] `GET /messaging/threads/:id/messages` → 200 with cursor
- [ ] `PATCH /messaging/threads/:id/settings` → is_muted updated
- [ ] `DELETE /messaging/threads/:id/messages/:msgId` → content cleared, not physically deleted

---

## Notifications Module (Cross-Module)

> Not a standalone user-facing module, but a critical shared service that every Phase 1 module depends on.

Base path: `/api/v1/notifications`

### Tables
- `notifications` (from `010_messaging.sql` or separate `011_notifications.sql`)

### API

#### `GET /notifications`
- **Auth**: Required
- **Query**: `?cursor=<ts>&limit=20&unread_only=false`
- **Flow**: Fetch `notifications WHERE recipient_id = req.user.id ORDER BY created_at DESC`
- **Response 200**: Notification list with `is_read` state

#### `PATCH /notifications/:notificationId/read`
- **Auth**: Required
- **Flow**: `UPDATE notifications SET is_read = true WHERE id = $1 AND recipient_id = $2`
- **Response 200**: `{ "message": "Marked as read" }`

#### `PATCH /notifications/read-all`
- **Auth**: Required
- **Flow**: Bulk mark all as read for `recipient_id = req.user.id`
- **Response 200**: `{ count: number }` — how many marked

### `src/modules/notifications/notifications.service.ts`

```typescript
async function createNotification(params: {
  recipientId: string;
  actorId?: string;
  type: NotificationAction;
  entityId?: string;
  entityType: NotificationEntity;
  title: string;
  body: string;
}): Promise<void> {
  // 1. Insert into notifications table
  // 2. Send FCM push (via push.service.ts) if recipient has device tokens
  //    and notification_preferences allows this type
}
```

### `src/modules/notifications/push.service.ts`

```typescript
async function sendPush(recipientId: string, payload: FCMPayload): Promise<void> {
  // 1. Fetch device_tokens from profiles
  // 2. Check notification_preferences
  // 3. Send via firebase-admin messaging.sendEachForMulticast()
  // 4. Remove invalid tokens (FCM returns UNREGISTERED for invalid tokens)
}
```

---

## Phase 2 & 3 — High-Level Outline

### Phase 2 — Monetization (Weeks 9–14)

#### Module 3: Marketplace

**Key implementation work:**
- DB migrations: `products`, `orders`, `product_subscriptions`, `product_reviews`, `seller_reviews`
- Product CRUD with variant support (`variants` jsonb)
- Full-text + fuzzy search (`pg_trgm` on `title`, GIN on `species_tags`)
- Personalized "For Your Pets" feed (query products where `species_tags @> owner's pets' species`)
- Cart + checkout flow (multi-vendor cart stored client-side or in `jsonb` session)
- Payment gateway integration: **Paymob** or **Fawry** (decision required — see Open Decisions)
  - Webhook endpoint: `POST /marketplace/webhooks/payment` — update `orders.status` on payment events
- Subscription order scheduler (`subscriptionOrders.job.ts` — daily 6AM)
- Product review system (tied to verified orders)

#### Module 4: Services & Booking

**Key implementation work:**
- DB migrations: `service_providers`, `service_listings`, `bookings`, `provider_availability`, `booking_reviews`, `walk_tracking`
- Service provider onboarding flow (document upload for certifications → `verification_requests`)
- Availability calendar management (conflict detection query)
- Booking flow with payment (same gateway as Marketplace)
- Walk tracking via Supabase Realtime WebSocket (Phase 2 interim) — client updates GPS every 10s, stored in `walk_tracking.route_points` jsonb
- Emergency vet tab: `WHERE is_emergency_available = true ORDER BY ST_Distance(location, $userPoint)`

---

### Phase 3 — Depth & Safety (Weeks 15–20)

#### Module 5: Health & Records

**Key implementation work:**
- DB migrations: `vet_visits`, `vaccinations`, `medications`, `medication_doses`, `weight_entries`, `health_conditions`, `health_access_links`
- Vaccination reminder job (`vaccineReminder.job.ts` — daily 9AM)
- Medication reminder job (`medicationReminder.job.ts` — every 30 min)
- PDF health export: Supabase Edge Function using Puppeteer/WeasyPrint → S3 → return download URL
- Vet access sharing: generate `access_code` → vet hits `GET /health/access/:code` → returns full health record
- Weight chart data: `SELECT weight_kg, date FROM weight_entries WHERE pet_id = $1 ORDER BY date`

#### Module 7: Lost & Found

**Key implementation work:**
- DB migrations: `missing_reports`, `sightings`, `found_reports`
- Alert broadcast: Supabase Edge Function triggered on `missing_reports` INSERT → PostGIS radius query → bulk FCM push
- Missing poster generation: Edge Function using `sharp` node module → compose pet photo + template → S3 upload → return CDN URL
- Auto-match between `found_reports` and `missing_reports`: score by species match + location proximity + description similarity

#### Module 10: Admin & Trust & Safety

**Key implementation work:**
- DB migrations: `reports`, `moderation_actions`, `audit_logs`, `feature_flags`, `blocked_keywords`
- Admin panel: **separate Next.js app** (Vercel) with its own auth (admin-only roles)
- Report queue API: `GET /admin/reports?status=pending` — sorted by priority
- Moderation actions API: `POST /admin/users/:userId/actions` (warn/suspend/ban)
- Audit log: all admin API calls insert into `audit_logs` (middleware layer)
- Feature flags API: `GET/PATCH /admin/feature-flags/:key`
- Content moderation: MVP = human review queue; Phase 3+ = add AWS Rekognition pre-filter

---

## Master Task List

### 🏗️ Scaffolding (do first, blocks everything)

- [ ] Initialize TypeScript project with `npm init` and install dev dependencies
- [ ] Configure `tsconfig.json` (strict mode, NodeNext module resolution)
- [ ] Configure `.eslintrc.json` (strict TypeScript rules)
- [ ] Configure `.prettierrc`
- [ ] Set up `husky` pre-commit hook → runs `lint-staged` → ESLint + type-check
- [ ] Write `docker-compose.yml` (MinIO + Redis)
- [ ] Initialize Supabase CLI (`npx supabase init`)
- [ ] Create `.env.example` with all required keys
- [ ] Set up `vitest` for unit tests + `supertest` for integration tests
- [ ] Implement `src/config/env.ts` — Zod env validation on startup
- [ ] Implement `src/config/supabase.ts` — Supabase client init
- [ ] Implement `src/config/s3.ts` — AWS S3 client
- [ ] Implement `src/config/firebase.ts` — Firebase Admin init
- [ ] Implement `src/common/utils/response.util.ts` (`sendSuccess`, `sendError`)
- [ ] Implement `src/common/utils/appError.util.ts` (`AppError` class)
- [ ] Implement `src/common/middleware/errorHandler.middleware.ts`
- [ ] Implement `src/common/middleware/auth.middleware.ts` (JWT via Supabase)
- [ ] Implement `src/common/middleware/roles.middleware.ts` (`requireRole()`)
- [ ] Implement `src/common/middleware/validate.middleware.ts` (Zod validation)
- [ ] Implement `src/common/middleware/rateLimit.middleware.ts` (Redis-backed)
- [ ] Implement `src/common/utils/upload.util.ts` (S3 presigned URL generator)
- [ ] Implement `src/common/utils/pagination.util.ts` (cursor + offset helpers)
- [ ] Implement `src/common/utils/geo.util.ts` (PostGIS query builders)
- [ ] Implement `src/app.ts` (middleware chain + route mounting + Swagger)
- [ ] Implement `src/server.ts` (graceful shutdown — SIGINT/SIGTERM)
- [ ] Verify server starts without errors: `npm run dev`

---

### 🗄️ Database — Phase 1

- [ ] Enable extensions: `pgcrypto`, `postgis`, `pg_trgm` in Supabase dashboard
- [ ] Review existing `supabase/migrations/001_extensions_and_enums.sql`
- [ ] Review existing `supabase/migrations/002_auth_and_profiles.sql`
- [ ] Review existing `supabase/migrations/003_pet_profiles.sql`
- [ ] Review existing `supabase/migrations/004_social_and_threads.sql`
- [ ] Review existing `supabase/migrations/005_matchmaking.sql`
- [ ] Review existing `supabase/migrations/006_messaging.sql`
- [ ] Review existing `supabase/migrations/007_remaining_modules.sql`
- [ ] Ensure RLS policies and Triggers are fully defined in all migration files
- [ ] Write `supabase/seed.sql` — breeds data (50+ breeds), feature flags, test user + pet
- [ ] Run migrations locally: `npx supabase db reset`
- [ ] Verify all tables + indexes created correctly in Supabase Studio

---

### 🖥️ Frontend — Auth & Users Phase
- [ ] Scaffold Next.js (App Router) project in `petspot-frontend/`
- [ ] Configure Tailwind CSS + shadcn/ui
- [ ] Implement UI: Signup / Login / Forgot Password pages
- [ ] Implement UI: Profile Settings (Avatar upload, bio, display name)
- [ ] Integrate Supabase Auth SSR (Server-Side Rendering) helpers
- [ ] Connect frontend to backend `auth` and `users` REST APIs

---

### 🔐 Module: Auth (Module 9a)

- [x] `src/modules/auth/dto/misc.dto.ts` — Zod schemas (LogoutSchema only)
- [x] `src/modules/auth/swagger/auth.swagger.dto.ts` — Swagger DTOs
- [x] `src/modules/auth/swagger/auth.swagger.schemas.ts` — Swagger responses
- [x] `src/modules/auth/auth.service.ts`:
  - [x] `signup()` — Supabase signUp + profile insert
  - [x] `login()` — Supabase signIn + is_active/is_suspended check + last_login_at update
  - [x] `refreshToken()` — Supabase refreshSession
  - [x] `logout()` — Supabase signOut + optional all-devices token revocation
  - [x] `forgotPassword()` — Supabase resetPasswordForEmail
  - [x] `resetPassword()` — Supabase updateUser
  - [x] `sendPhoneOtp()` — Supabase OTP
  - [x] `verifyPhoneOtp()` — Supabase verify OTP + update profile
- [x] `src/modules/auth/auth.controller.ts` — route handlers
- [x] `src/modules/auth/auth.module.ts` — NestJS module
- [ ] Unit tests: `tests/unit/auth.service.test.ts`
- [ ] Integration tests: `tests/integration/auth.routes.test.ts`

---

### 👤 Module: Users (Module 9b)

- [x] `src/modules/users/dto/update-profile.dto.ts` + `user-misc.dto.ts`
- [x] `src/modules/users/swagger/users.swagger.dto.ts`
- [x] `src/modules/users/swagger/users.swagger.schemas.ts`
- [x] `src/modules/users/users.service.ts`:
  - [x] `getMe()` — fetch profile by ID
  - [x] `updateProfile()` — partial profile update
  - [x] `getAvatarUploadUrl()` — S3 presigned URL
  - [x] `registerDeviceToken()` — FCM token management
  - [x] `removeDeviceToken()` — FCM token management
  - [x] `deleteAccount()` — soft delete (is_active = false)
- [x] `src/modules/users/users.controller.ts` — route handlers
- [x] `src/modules/users/users.module.ts` — NestJS module
- [ ] Unit tests: `tests/unit/users.service.test.ts`
- [ ] Integration tests: `tests/integration/users.routes.test.ts`

---

### 🐾 Module: Pet Profiles (Module 1)

- [ ] `src/modules/pets/pets.validation.ts` — Zod schemas (createPet, updatePet, addPhoto)
- [ ] `src/modules/pets/pets.types.ts` — TypeScript types
- [ ] `src/modules/pets/breeds.service.ts`:
  - [ ] `searchBreeds(species, query)` — fuzzy search
  - [ ] `getBreedById(breedId)` — direct lookup
  - [ ] `validateBreedIds(breedIds, species)` — batch validate breed/species match
- [ ] `src/modules/pets/pets.service.ts`:
  - [ ] `createPet(ownerId, data)` — validate breeds, insert with PostGIS point
  - [ ] `getPetsByOwner(ownerId, requestingUserId?)` — visibility-filtered list
  - [ ] `getPetById(petId, requestingUserId?)` — single pet with breed resolution + visibility check
  - [ ] `updatePet(petId, ownerId, data)` — ownership check + update
  - [ ] `deletePet(petId, ownerId)` — memorial mode or hard delete
  - [ ] `getPhotoUploadUrl(petId, ownerId, mimeType, photoType)` — S3 presigned URL
  - [ ] `addPhoto(petId, ownerId, cdnUrl, caption)` — append to photos jsonb
  - [ ] `removePhoto(petId, ownerId, photoIndex)` — remove from photos jsonb
  - [ ] `getVideoUploadUrl(petId, ownerId, mimeType)` — S3 presigned URL
  - [ ] `generateQRCode(petId)` — S3 upload + update qr_code_url
- [ ] `src/modules/pets/pets.controller.ts` — route handlers
- [ ] `src/modules/pets/pets.routes.ts` — router + Swagger JSDoc
- [ ] Unit tests: `tests/unit/pets.service.test.ts`
- [ ] Integration tests: `tests/integration/pets.routes.test.ts`

---

### 📱 Module: Social Feed (Module 6)

- [ ] `src/modules/social/social.validation.ts` — Zod schemas (createPost, createComment, createCommunity, etc.)
- [ ] `src/modules/social/posts.service.ts`:
  - [ ] `getFeed(userId, type, cursor, limit)` — chronological + blocked user exclusion
  - [ ] `createPost(authorId, data)` — hashtag extraction, pet ownership check, insert
  - [ ] `getPostById(postId, requestingUserId?)` — with like/save status
  - [ ] `updatePost(postId, authorId, data)` — author-only update
  - [ ] `deletePost(postId, requestingUserId, roles)` — author or moderator
  - [ ] `likePost(userId, postId, reaction)` — upsert like + notification
  - [ ] `unlikePost(userId, postId)` — remove like
  - [ ] `savePost(userId, postId, collectionName)` — upsert save
  - [ ] `unsavePost(userId, postId)` — remove save
  - [ ] `getMediaUploadUrl(userId, postId, mimeType)` — S3 presigned URL
  - [ ] `getExploreFeed(query, type, cursor)` — trending or hashtag search
- [ ] `src/modules/social/stories.service.ts`:
  - [ ] `createStory(authorId, mediaUrl, mediaType)` — insert with 24h expiry
  - [ ] `getFollowedStories(userId)` — active stories from followed accounts
  - [ ] `reactToStory(userId, storyId, reaction)` — append to reactions jsonb
- [ ] `src/modules/social/comments.service.ts`:
  - [ ] `getComments(postId, cursor, limit)` — paginated with replies
  - [ ] `createComment(authorId, postId, data)` — depth enforcement, insert, notification
  - [ ] `deleteComment(commentId, requestingUserId, roles)` — author or moderator
- [ ] `src/modules/social/social.service.ts` (follow/block logic):
  - [ ] `followUser(followerId, followingId)` — block check, insert, notification
  - [ ] `unfollowUser(followerId, followingId)` — delete
  - [ ] `blockUser(blockerId, blockedId)` — insert block + remove follows
  - [ ] `unblockUser(blockerId, blockedId)` — delete block
- [ ] `src/modules/social/communities.service.ts`:
  - [ ] `createCommunity(adminId, data)` — insert + auto-join creator
  - [ ] `joinCommunity(userId, communityId)` — insert member + increment count
  - [ ] `getCommunityPosts(communityId, userId, cursor)` — pinned first
  - [ ] `createCommunityPost(communityId, authorId, data)` — member check + insert
- [ ] `src/modules/social/social.controller.ts` — all route handlers
- [ ] `src/modules/social/social.routes.ts` — router + Swagger JSDoc
- [ ] Background jobs:
  - [ ] `src/jobs/storyCleanup.job.ts` — hourly: delete expired stories from DB + S3
  - [ ] `src/jobs/trendingHashtags.job.ts` — every 30 min: aggregate hashtags → Redis
- [ ] Unit tests: `tests/unit/posts.service.test.ts`, `tests/unit/comments.service.test.ts`
- [ ] Integration tests: `tests/integration/social.routes.test.ts`

---

### 💘 Module: Matchmaking (Module 2)

- [ ] `src/modules/matchmaking/matchmaking.validation.ts` — Zod schemas (discover, swipe, playdate, breeding inquiry)
- [ ] `src/modules/matchmaking/compatibility.service.ts`:
  - [ ] `computeCompatibilityScore(petA, petB)` — personality tags, species, size, gender
- [ ] `src/modules/matchmaking/swipes.service.ts`:
  - [ ] `recordSwipe(swiperPetId, swipedPetId, direction, matchType)` — atomic mutual check, match creation, thread creation
- [ ] `src/modules/matchmaking/matchmaking.service.ts`:
  - [ ] `discoverPets(myPetId, userId, filters)` — PostGIS radius + exclusions
  - [ ] `discoverPetsForMap(myPetId, userId, filters)` — summary-only, capped at 200
  - [ ] `getMatches(userId, petId?, status?, cursor)` — all user's matches
  - [ ] `getMatchById(matchId, userId)` — with both pet profiles
  - [ ] `unmatch(matchId, userId)` — status update + archive thread
- [ ] `src/modules/matchmaking/playdates.service.ts`:
  - [ ] `proposePlaydate(matchId, proposedBy, data)` — future date validation, insert, push
  - [ ] `updatePlaydate(playdateId, userId, status)` — confirmation/cancellation logic
  - [ ] `ratePlaydate(playdateId, userId, rating)` — post-completion rating
- [ ] `src/modules/matchmaking/matchmaking.controller.ts` — route handlers
- [ ] `src/modules/matchmaking/matchmaking.routes.ts` — router + Swagger JSDoc
- [ ] Background jobs:
  - [ ] `src/jobs/playdateReminder.job.ts` — every 15 min: upcoming playdates → FCM push
  - [ ] `src/jobs/compatibilityRefresh.job.ts` — nightly: recompute scores for changed pets
- [ ] Unit tests: `tests/unit/matchmaking.service.test.ts`, `tests/unit/compatibility.service.test.ts`
- [ ] Integration tests: `tests/integration/matchmaking.routes.test.ts`

---

### 💬 Module: Messaging (Module 8)

- [ ] `src/modules/messaging/messaging.validation.ts` — Zod schemas (createThread, sendMessage, updateSettings)
- [ ] `src/modules/messaging/messaging.service.ts`:
  - [ ] `getThreads(userId, filter, cursor)` — participant query + settings join
  - [ ] `createThread(creatorId, participantIds, type, contextType?, contextId?)` — dedup for direct
  - [ ] `getThreadById(threadId, userId)` — participant check + context card
  - [ ] `getMessages(threadId, userId, cursor, direction)` — paginated, mark delivered
  - [ ] `sendMessage(threadId, senderId, data)` — keyword check, insert, FCM push
  - [ ] `getMediaUploadUrl(threadId, userId, mimeType, fileType)` — S3 presigned URL
  - [ ] `markAsRead(threadId, messageId, userId)` — update read_by + reset unread_count
  - [ ] `deleteMessage(messageId, senderId)` — soft delete, clear content
  - [ ] `updateThreadSettings(threadId, userId, settings)` — upsert settings
  - [ ] `addGroupMembers(threadId, adminId, userIds)` — 50-member cap
  - [ ] `removeGroupMember(threadId, adminId, userId)` — admin or self
- [ ] `src/modules/notifications/push.service.ts`:
  - [ ] `sendPush(recipientId, payload)` — FCM multicast + invalid token cleanup
- [ ] `src/modules/notifications/notifications.service.ts`:
  - [ ] `createNotification(params)` — DB insert + push send
- [ ] `src/modules/notifications/notifications.controller.ts` — route handlers
- [ ] `src/modules/notifications/notifications.routes.ts` — router + Swagger JSDoc
- [ ] `src/modules/messaging/messaging.controller.ts` — route handlers
- [ ] `src/modules/messaging/messaging.routes.ts` — router + Swagger JSDoc
- [ ] Unit tests: `tests/unit/messaging.service.test.ts`
- [ ] Integration tests: `tests/integration/messaging.routes.test.ts`

---

### ✅ End-to-End Verification

- [ ] Full signup → login → create pet → post to feed → match with another pet → chat flow works end-to-end
- [ ] Supabase Realtime: two clients subscribed to same thread receive messages in real-time
- [ ] FCM push: message sends FCM push to offline device token
- [ ] S3 presigned URL: client can upload directly to MinIO (local) using returned URL
- [ ] Rate limiting: 6th auth request in 15 min returns 429
- [ ] Graceful shutdown: SIGINT correctly closes server and Realtime subscriptions
- [ ] Swagger: all Phase 1 endpoints documented at `GET /api-docs`

---

## Open Decisions

> These must be resolved before or during Phase 1 implementation begins. They are flagged here because they impact architectural choices that are hard to change later.

---

### 1. 🚨 Express vs. Hono — API Server Framework

**Options:**
| | Express | Hono |
|---|---|---|
| Ecosystem | Mature, massive middleware ecosystem | Smaller but growing fast |
| TypeScript | Good (with types) | Excellent (built in TypeScript) |
| Performance | Good | Excellent (Hono is ~6x faster in benchmarks) |
| Supabase Edge Functions | Not supported (Node.js only) | ✅ Supported (Deno runtime) |
| Learning curve | Familiar to most developers | Slightly new patterns |
| Middleware compat | Vast library of Express middleware | Growing, some Express compat layer |

**Recommendation**: **Express** for the standalone Node.js backend (team familiarity, middleware ecosystem). **Hono** specifically for Supabase Edge Functions (they run on Deno). This hybrid is clean: Edge Functions = Hono micro-handlers, main API = Express.

**Decision needed**: Confirm Express for main API or switch fully to Hono.

---

### 2. 💳 Payment Gateway — Fawry vs. Paymob

**Phase 2 decision, but must decide early** (affects Marketplace + Services backend design, webhook URLs registered with gateway).

| | Fawry | Paymob |
|---|---|---|
| Egypt market share | High (widely known by consumers) | Very high (developer-friendly) |
| Developer experience | Dated docs | Excellent REST APIs + sandbox |
| Integration complexity | Medium | Low |
| Supported methods | Fawry reference codes, cards, wallets | Cards, wallets, Fawry, Valu, Cash |
| Cash on delivery | Via Fawry reference | Via cash collection agents |

**Recommendation**: **Paymob** — better developer experience, wider payment method support, excellent sandbox environment.

**Decision needed**: Confirm Paymob, or use Fawry, or Stripe Egypt (limited market penetration for cash users).

---

### 3. 🗺️ Schema Ambiguity — Pet Location vs. Owner Location

**Issue discovered**: The `pets` table has a `location geography(Point, 4326)` column. But should matchmaking proximity be based on:
- **Pet's location** (where the pet physically is — useful for near-real-time matching)
- **Owner's location** (where the owner lives — more stable, from `profiles.location_city`)

**Current schema**: Both exist — `pets.location` (PostGIS point) and `profiles.location_city` (text).

**Recommendation**: Use `pets.location` (updated when owner opens the app / grants GPS) for matchmaking. Fall back to owner's home city if no GPS available. This requires:
- Mobile app to update `pets.location` on app open (periodic, not real-time)
- A `PATCH /pets/:petId/location` endpoint (or include in PATCH /pets/:petId)
- Consider privacy: add `location_sharing_enabled` field to pets (currently only on profiles)

**Decision needed**: Confirm pet location strategy.

---

### 4. 🔒 RLS Policy Pattern — Admin/Moderator Access

**Issue**: RLS policies checking for moderator/admin roles require a cross-table join on `profiles.roles`. This is verbose and can be slow if not cached.

**Options:**
1. **Pattern A** (recommended): Use a PostgreSQL function `is_admin()` or `has_role(role)`:
   ```sql
   CREATE FUNCTION has_role(role user_role) RETURNS boolean AS $$
     SELECT $1 = ANY(
       SELECT unnest(roles) FROM profiles WHERE id = auth.uid()
     );
   $$ LANGUAGE sql SECURITY DEFINER STABLE;
   ```
   Then RLS: `USING (is_admin() OR ...)` — cleaner, cacheable within a transaction

2. **Pattern B**: Custom JWT claim — include `roles` in the Supabase JWT at login via a Supabase Auth hook. Then read from `auth.jwt() -> 'roles'`. Fastest but requires Auth hook setup.

**Recommendation**: **Pattern B** — JWT claims are the cleanest approach and don't require extra DB queries in RLS.

**Decision needed**: Confirm JWT claim approach for roles. Requires setting up Supabase Auth `custom_access_token_hook`.

---

### 5. 📦 Feed Strategy — Fan-out on Write vs. Read

**Current plan**: Fan-out on read (query posts from followed users on each feed load).

**Issue**: At scale (users following 500+ accounts), the fan-out query becomes expensive.

**For Phase 1 MVP**: Fan-out on read is fine. Redis caches assembled feed pages for 60 seconds.

**For Phase 2/3**: If query performance degrades, consider a materialized feed table (`user_feed` with `user_id`, `post_id`, `created_at`) written to on post creation (fan-out on write). The architecture doc already notes this trade-off.

**Decision needed**: No immediate action — flag for review at 10K active users. Document the threshold trigger.

---

*Generated: June 2026*
*Next action: Review this plan, resolve Open Decisions, then begin executing the Master Task List from top to bottom.*
