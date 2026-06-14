# PetSpot Backend — Complete Architecture Guide

> **Your Rosetta Stone from Pulsify → PetSpot.**
> Every file explained. Every connection mapped. Constant comparisons to the codebase you already know.

---

## Table of Contents

1. [The Big Picture — What Changed & Why](#1-the-big-picture)
2. [Technology Stack Comparison](#2-technology-stack-comparison)
3. [Request Lifecycle — How a Request Flows Through The System](#3-request-lifecycle)
4. [Complete File Tree (Annotated)](#4-complete-file-tree)
5. [Root Config Files — Every Single One](#5-root-config-files)
6. [Entry Point & App Bootstrap](#6-entry-point--app-bootstrap)
7. [The Module System — NestJS's #1 Concept](#7-the-module-system)
8. [Config Layer](#8-config-layer)
9. [Supabase Layer — Your New Database](#9-supabase-layer)
10. [Auth Module — Deep Dive](#10-auth-module)
11. [Common Layer — Shared Toolkit](#11-common-layer)
12. [Database Migrations](#12-database-migrations)
13. [Scripts & Docs](#13-scripts--docs)
14. [Tests](#14-tests)
15. [Docker & Infrastructure](#15-docker--infrastructure)
16. [Pulsify ↔ PetSpot Concept Map](#16-pulsify--petspot-concept-map)

---

## 1. The Big Picture

In Pulsify, you had a **flat Express.js** app where you manually wired everything:
- You wrote `server.js` → called `connectDB()` → imported `app.js`
- `app.js` manually chained middleware (`helmet`, `cors`, `rateLimit`) then `app.use("/v1", routes)`
- Each route file manually `new`-ed its service and controller

**PetSpot uses NestJS**, which is a **framework that wires everything for you** using a system called **Dependency Injection (DI)** and **Modules**. Instead of you manually importing and connecting things, you **declare** what you need and NestJS connects it all.

```mermaid
graph LR
    subgraph "Pulsify (What You Know)"
        A[server.js] --> B[app.js]
        B --> C[routes/index.js]
        C --> D[auth.routes.js]
        D -->|manually creates| E[AuthController]
        D -->|manually creates| F[AuthService]
        F -->|manually imports| G[userRepository]
        G -->|manually imports| H[User Model - Mongoose]
    end

    subgraph "PetSpot (What's New)"
        I[main.ts] -->|creates| J[AppModule]
        J -->|imports| K[AuthModule]
        K -->|declares| L[AuthController]
        K -->|provides| M[AuthService]
        M -->|NestJS auto-injects| N[SupabaseService]
        N -->|talks to| O[Supabase - PostgreSQL]
    end
```

> [!IMPORTANT]
> **The single biggest mental shift**: In Pulsify you wrote `const authService = new AuthService(userRepository, tokenUtility, ...)`. In PetSpot, you just write `constructor(private authService: AuthService)` and NestJS figures out how to create it and give it to you. That's Dependency Injection.

---

## 2. Technology Stack Comparison

| Concern | Pulsify (What You Know) | PetSpot (What's New) |
|---------|------------------------|---------------------|
| **Language** | JavaScript (ES Modules) | **TypeScript** (compiled to JS) |
| **Framework** | Express.js (minimal, manual wiring) | **NestJS** (opinionated, auto-wiring) |
| **Database** | MongoDB + Mongoose ODM | **PostgreSQL via Supabase** (SQL + REST API) |
| **Auth** | Custom JWT (you wrote `jwt.utils.js`) | **Supabase Auth** (handles JWT, sessions, OAuth) |
| **Validation** | Joi schemas + custom factory | **Zod schemas** + custom pipe |
| **File Storage** | AWS S3 direct upload | **Supabase Storage** (signed URLs) |
| **Search** | Meilisearch | Not implemented yet |
| **Caching/Jobs** | Redis + BullMQ + node-cron | Redis (planned), jobs dir empty |
| **Real-time** | Socket.io (custom) | Not implemented yet |
| **Push Notifications** | Firebase Admin (custom) | Firebase Admin (planned) |
| **API Docs** | Postman collections | **Swagger/OpenAPI** (auto-generated!) |
| **Testing** | Mocha + Chai + Sinon | **Jest** (NestJS default) |

---

## 3. Request Lifecycle

This is the key thing to internalize — here's what happens when the frontend sends `POST /api/v1/auth/login`:

```mermaid
sequenceDiagram
    participant Client
    participant main.ts as main.ts<br/>(Entry Point)
    participant Filter as HttpExceptionFilter<br/>(Catches Errors)
    participant Interceptor as ResponseInterceptor<br/>(Wraps Responses)
    participant Pipe as ZodValidationPipe<br/>(Validates Body)
    participant Guard as AuthGuard<br/>(Checks JWT)
    participant Controller as AuthController<br/>(Handles HTTP)
    participant Service as AuthService<br/>(Business Logic)
    participant Supabase as SupabaseService<br/>(DB Client)
    participant DB as Supabase PostgreSQL

    Client->>main.ts: POST /api/v1/auth/login
    main.ts->>Pipe: Body → ZodValidationPipe
    Pipe->>Pipe: LoginSchema.parse(body)
    Note over Pipe: ❌ If invalid → BadRequestException → Filter catches it
    Pipe->>Controller: Validated LoginDto
    Controller->>Service: authService.login(dto)
    Service->>Supabase: supabase.auth.signInWithPassword()
    Supabase->>DB: Query auth.users
    DB-->>Supabase: User data + session
    Supabase-->>Service: { data, error }
    Service->>Supabase: supabase.from('profiles').select()
    Supabase->>DB: Query profiles table
    DB-->>Supabase: Profile data
    Service-->>Controller: { access_token, user }
    Controller-->>Interceptor: raw data
    Interceptor-->>Client: { status: "success", data: { access_token, user } }
```

### Pulsify Comparison

In Pulsify, this was: `Route → Middleware (auth, validation) → Controller → Service → Repository → Model → MongoDB`

In PetSpot, it's: `Route (defined by decorators) → Pipe (validation) → Guard (auth) → Controller → Service → SupabaseService → Supabase PostgreSQL`

> [!NOTE]
> **No Repository or Model layer!** Supabase gives you a REST-like client (`supabase.from('profiles').select(...)`) so you query the DB directly from the service. The "model" is defined in SQL migrations instead of Mongoose schemas.

---

## 4. Complete File Tree

```
petspot-backend/
│
│── .env                          # 🔐 Real env vars (gitignored in prod)
│── .env.example                  # 📋 Template showing what vars are needed
│── .eslintrc.json                # 🔧 Linting rules for TypeScript
│── .prettierrc                   # 🔧 Code formatting rules
│── docker-compose.yml            # 🐳 Local MinIO (S3 alternative) + Redis
│── package.json                  # 📦 Dependencies & npm scripts
│── tsconfig.json                 # ⚙️ TypeScript compiler settings
│── tsconfig.build.json           # ⚙️ Production build settings (excludes tests)
│
├── src/                          # 🏗️ ALL source code lives here
│   ├── main.ts                   # 🚀 THE entry point (like server.js)
│   ├── app.module.ts             # 🧩 Root module (wires everything together)
│   ├── app.controller.ts         # 💓 Health check endpoint
│   │
│   ├── config/
│   │   └── env.ts                # ✅ Zod-validated environment variables
│   │
│   ├── supabase/
│   │   ├── supabase.module.ts    # 🧩 Makes SupabaseService available everywhere
│   │   └── supabase.service.ts   # 🔌 Creates & exposes the Supabase client
│   │
│   ├── auth/
│   │   ├── auth.module.ts        # 🧩 Wires auth controller + service + guard
│   │   ├── auth.controller.ts    # 🎮 ALL auth HTTP endpoints (15 endpoints!)
│   │   ├── auth.service.ts       # 🧠 ALL auth business logic
│   │   ├── auth.controller.spec.ts  # 🧪 Controller unit test (placeholder)
│   │   ├── auth.service.spec.ts     # 🧪 Service unit test (placeholder)
│   │   │
│   │   ├── dto/                  # 📐 Data Transfer Objects (validation schemas)
│   │   │   ├── signup.dto.ts     #    Signup validation (Zod)
│   │   │   ├── login.dto.ts      #    Login validation
│   │   │   ├── refresh-token.dto.ts  # Token refresh validation
│   │   │   ├── password.dto.ts   #    Forgot + Reset password validation
│   │   │   ├── verify-email.dto.ts   # Email verification validation
│   │   │   ├── phone-otp.dto.ts  #    Phone OTP send + verify validation
│   │   │   ├── update-profile.dto.ts # Profile update validation
│   │   │   └── misc.dto.ts       #    Logout, avatar upload, delete, device token
│   │   │
│   │   └── swagger/              # 📖 Swagger/OpenAPI documentation classes
│   │       ├── auth.swagger.dto.ts      # Request body docs for Swagger UI
│   │       └── auth.swagger.schemas.ts  # Response example schemas
│   │
│   ├── common/                   # 🧰 Shared utilities used across ALL modules
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts  # @CurrentUser() — gets user from request
│   │   │   └── roles.decorator.ts         # @Roles('admin') — marks role requirements
│   │   │
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts   # Catches ALL errors, formats response
│   │   │
│   │   ├── guards/
│   │   │   ├── auth.guard.ts     # 🔒 Verifies JWT token (like auth.middleware.js)
│   │   │   └── roles.guard.ts    # 🔒 Checks user roles (like requireAdmin)
│   │   │
│   │   ├── interceptors/
│   │   │   └── response.interceptor.ts  # Wraps all responses in { status, data }
│   │   │
│   │   ├── pipes/
│   │   │   └── zod-validation.pipe.ts   # Validates request body with Zod schemas
│   │   │
│   │   ├── types/
│   │   │   └── auth.types.ts     # TypeScript interfaces (AuthUser, UserRole, etc.)
│   │   │
│   │   └── utils/
│   │       └── appError.util.ts  # Custom error class with code + statusCode
│   │
│   └── jobs/                     # ⏰ Background jobs (EMPTY — not implemented yet)
│
├── supabase/
│   ├── migrations/               # 📊 SQL files that create your database schema
│   │   ├── 001_extensions_and_enums.sql  # PostgreSQL extensions + all enum types
│   │   ├── 002_auth_and_profiles.sql     # profiles, refresh_tokens, verification_requests
│   │   ├── 003_pet_profiles.sql          # pets, pet_photos, pet_medical_info
│   │   ├── 004_social_and_threads.sql    # posts, comments, follows, reactions
│   │   ├── 005_matchmaking.sql           # match_pools, swipes, playdates, breeding
│   │   ├── 006_messaging.sql             # threads, messages, thread_participants
│   │   └── 007_remaining_modules.sql     # marketplace, services, health, lost&found, admin
│   │
│   └── functions/                # Supabase Edge Functions (EMPTY — not used yet)
│
├── scripts/
│   └── generate-api-docs.ts      # 📝 Auto-generates Markdown API docs from Swagger
│
├── tests/                        # 🧪 Test directories (all empty — scaffolded for later)
│   ├── fixtures/
│   ├── integration/
│   └── unit/
│
├── docs/
│   └── api/
│       ├── auth-api.md           # 📖 Auto-generated auth API reference
│       └── health-api.md         # 📖 Auto-generated health API reference
│
└── dist/                         # 📦 Compiled JavaScript output (auto-generated)
```

---

## 5. Root Config Files

### [package.json](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/package.json)
**What it does:** Defines dependencies and npm scripts. Same concept as Pulsify.

| Script | Command | What It Does |
|--------|---------|-------------|
| `npm run dev` | `nest start --watch` | Starts the server in watch mode (like `nodemon server.js`) |
| `npm run build` | `nest build` | Compiles TypeScript → JavaScript into `dist/` |
| `npm start` | `node dist/main` | Runs the compiled production build |
| `npm test` | `jest` | Runs unit tests |
| `npm run docs:generate` | `ts-node scripts/generate-api-docs.ts` | Generates Markdown API docs from Swagger |

**Key dependency differences from Pulsify:**
- `@nestjs/*` — The framework itself (replaces raw Express)
- `@supabase/supabase-js` — Database client (replaces Mongoose)
- `zod` — Validation (replaces Joi)
- `@nestjs/swagger` — Auto-generates API docs (replaces Postman collections)
- `@nestjs/throttler` — Rate limiting (replaces `express-rate-limit`)

### [tsconfig.json](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/tsconfig.json)
**What it does:** Tells TypeScript how to compile. Key settings:
- `emitDecoratorMetadata: true` — **Required for NestJS** to read decorators like `@Controller`, `@Injectable`
- `experimentalDecorators: true` — Enables the decorator syntax
- `outDir: ./dist` — Compiled JS goes to `dist/`
- `strictNullChecks: true` — Forces you to handle `null`/`undefined`

> [!NOTE]
> **Pulsify didn't need this** because it was plain JavaScript. TypeScript adds compile-time type checking, meaning many bugs are caught before you even run the code.

### [tsconfig.build.json](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/tsconfig.build.json)
**What it does:** Extends `tsconfig.json` but excludes `node_modules`, `dist`, and test files from the production build.

### [.eslintrc.json](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/.eslintrc.json)
**What it does:** Linting rules. Like Pulsify's Prettier but stricter — enforces TypeScript-specific rules like `no-unused-vars`.

### [.prettierrc](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/.prettierrc)
**What it does:** Code formatting (semicolons, single quotes, 2-space tabs, 100 char line width).

### [.env.example](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/.env.example)
**What it does:** Template for environment variables. Shows what keys are needed without exposing real values.

---

## 6. Entry Point & App Bootstrap

### [main.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/main.ts) — *The entry point (like Pulsify's `server.js`)*

| What It Does | Pulsify Equivalent |
|-------------|-------------------|
| `NestFactory.create(AppModule)` | `import app from './src/app.js'` |
| `app.setGlobalPrefix('api/v1')` | `app.use("/v1", routes)` |
| `app.useGlobalFilters(new HttpExceptionFilter())` | `app.use(errorMiddleware.errorHandler)` |
| `app.useGlobalInterceptors(new ResponseInterceptor())` | No equivalent — Pulsify didn't wrap responses |
| Swagger setup block | No equivalent — Pulsify used Postman |
| `app.listen(process.env.PORT ?? 3000)` | `httpServer.listen(PORT)` |
| `process.on('SIGINT', ...)` | No equivalent — Pulsify didn't handle graceful shutdown |

> [!TIP]
> The Swagger setup (lines 18–52) automatically generates an interactive API documentation page at `http://localhost:3000/api-docs`. This replaces all those Postman collection JSON files you had in `PostDoc/`.

### [app.controller.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/app.controller.ts) — *Health check*

```typescript
@Controller('health')  // ← This means this handles GET /api/v1/health
export class AppController {
  @Get()               // ← HTTP GET method
  checkHealth() {
    return { status: 'healthy', timestamp: new Date().toISOString() };
  }
}
```

**Pulsify equivalent:** The `app.get("/v1/health", ...)` in [app.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/app.js#L45-L52).

---

## 7. The Module System

> [!IMPORTANT]
> **This is THE concept that makes PetSpot feel alien if you come from Express.** In Pulsify, everything was manually imported. In NestJS, you organize code into **Modules** — self-contained units that declare what they contain and what they export.

### [app.module.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/app.module.ts) — *The Root Module*

```typescript
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),     // Loads .env → available everywhere
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),  // Rate limiting
    SupabaseModule,                                // Database client
    AuthModule,                                    // Auth feature
  ],
  controllers: [AppController],  // Health check controller
  providers: [],                 // No root-level services
})
export class AppModule {}
```

**Think of it as the Pulsify `routes/index.js`** but more powerful — it doesn't just wire routes, it wires services, guards, and everything else.

**Module anatomy:**
- `imports` → Other modules this module needs (like importing packages)
- `controllers` → HTTP endpoint handlers (like route handlers)
- `providers` → Services/logic that can be injected into controllers or other services
- `exports` → Things this module shares with other modules that import it

---

## 8. Config Layer

### [src/config/env.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/config/env.ts) — *Environment validation*

**Pulsify equivalent:** [config/index.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/config/index.js) — where you validated `JWT_SECRET`, `MONGODB_URI`, etc.

**What changed:** Instead of manually checking `if (!process.env.JWT_SECRET) throw ...`, you define a **Zod schema** that validates ALL env vars at startup. If anything's wrong, the app crashes immediately with a clear error.

```typescript
const envSchema = z.object({
  PORT: z.coerce.number().default(3000),          // Coerce string "3000" → number 3000
  SUPABASE_URL: z.string().url().or(z.string().length(0)).default(''),
  // ... every env var is declared here with type + default
});

const result = envSchema.safeParse(process.env);   // Validate!
if (!result.success) process.exit(1);              // Crash if invalid
export const env = result.data;                    // Type-safe env object
```

---

## 9. Supabase Layer

> [!IMPORTANT]
> **This replaces your entire MongoDB/Mongoose stack.** No `connectDB()`, no Model files, no Repository files. Supabase gives you a hosted PostgreSQL database with a JavaScript client that lets you query it directly.

### [supabase.module.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/supabase/supabase.module.ts)

```typescript
@Global()    // ← Makes SupabaseService available to ALL modules without importing
@Module({
  providers: [SupabaseService],
  exports: [SupabaseService],
})
export class SupabaseModule {}
```

**Pulsify equivalent:** [config/db.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/config/db.js) (`connectDB()`), but instead of connecting once, it creates a client that's shared everywhere.

### [supabase.service.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/supabase/supabase.service.ts)

```typescript
@Injectable()
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    // Creates the Supabase client using env vars
    this.supabase = createClient(supabaseUrl, supabaseKey, { ... });
  }

  getClient(): SupabaseClient {
    return this.supabase;  // Any service can call this to get the DB client
  }
}
```

**How it replaces your old stack:**

| Pulsify | PetSpot |
|---------|---------|
| `User.findById(id)` | `supabase.from('profiles').select('*').eq('id', id).single()` |
| `User.create(userData)` | `supabase.from('profiles').insert(userData)` |
| `User.findByIdAndUpdate(id, patch)` | `supabase.from('profiles').update(patch).eq('id', id)` |
| `User.findOne({ email })` | `supabase.from('profiles').select('*').eq('email', email).single()` |

---

## 10. Auth Module — Deep Dive

### [auth.module.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.module.ts) — *The wiring*

```typescript
@Module({
  controllers: [AuthController],       // Handles HTTP requests
  providers: [AuthService, AuthGuard], // Business logic + auth guard
  exports: [AuthGuard],               // Other modules can use the guard
})
export class AuthModule {}
```

**Pulsify equivalent:** This replaces the top of [auth.routes.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/routes/auth.routes.js#L12-L19) where you manually created `new AuthService(userRepository, tokenUtility, ...)`.

### [auth.controller.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.controller.ts) — *HTTP endpoint handler*

**15 endpoints defined here.** Let's break down how one endpoint is defined vs. Pulsify:

````carousel
**Pulsify way (auth.routes.js + auth.controller.js):**
```javascript
// auth.routes.js
router.post("/register", authController.register);

// auth.controller.js
register = async (req, res, next) => {
  try {
    if (!req.body.email || ...) return res.status(400).json({ error: "..." });
    const result = await this.authService.registerUser(userData);
    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};
```
<!-- slide -->
**PetSpot way (auth.controller.ts):**
```typescript
@Post('signup')                                            // Route definition
@HttpCode(HttpStatus.CREATED)                              // Status code 201
@ApiOperation({ summary: 'Register a new user' })          // Swagger docs
@ApiBody({ type: SignupApiDto })                           // Swagger body docs
@ApiResponse({ status: 201, description: '...' })          // Swagger response docs
@UsePipes(new ZodValidationPipe(SignupSchema))             // Auto-validates body
signup(@Body() dto: SignupDto) {                           // Extracts body
  return this.authService.signup(dto);                     // Calls service
}
// No try/catch! The global HttpExceptionFilter handles errors.
// No manual res.status().json()! The ResponseInterceptor wraps it.
```
````

**Key differences:**
1. **No `try/catch`** — The global `HttpExceptionFilter` catches everything
2. **No `res.status().json()`** — The `ResponseInterceptor` wraps all returns in `{ status: "success", data: ... }`
3. **No manual validation** — `@UsePipes(new ZodValidationPipe(SignupSchema))` does it automatically
4. **Swagger docs are in-line** — No separate Postman collection needed

**Protected endpoints use `@UseGuards(AuthGuard)`:**
```typescript
@Get('me')
@UseGuards(AuthGuard)                    // ← Like requireAuth middleware
@ApiBearerAuth('access-token')           // ← Swagger: shows lock icon
getMe(@CurrentUser() user: AuthUser) {   // ← Custom decorator extracts user
  return this.authService.getMe(user.id);
}
```

### [auth.service.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.service.ts) — *Business logic*

**Pulsify equivalent:** [auth.service.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/services/auth.service.js)

The biggest difference: **Supabase handles auth for you!**

| In Pulsify You Did This | In PetSpot Supabase Does It |
|-------------------------|---------------------------|
| `bcrypt.hash(password, 10)` | `supabase.auth.signUp({ email, password })` |
| `user.comparePassword(password)` | `supabase.auth.signInWithPassword({ email, password })` |
| `tokenUtility.generateAccessToken(...)` | Supabase returns `data.session.access_token` |
| `tokenUtility.generateRefreshToken(...)` | Supabase returns `data.session.refresh_token` |
| `tokenUtility.verifyToken(token)` | `supabase.auth.getUser(token)` |
| `emailService.sendVerificationEmail(...)` | Supabase sends it automatically on signup |
| `OAuthFactory.getStrategy(provider)` | Not yet implemented (Supabase supports it natively) |

### Auth DTOs (Data Transfer Objects)

**Pulsify equivalent:** [user.validation.middleware.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/middleware/user.validation.middleware.js) + [validation.factory.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/factories/validation.factory.js)

Each DTO file exports two things:
1. A **Zod schema** (like your Joi schemas) — used for runtime validation
2. A **TypeScript type** inferred from the schema — used for compile-time type checking

```typescript
// signup.dto.ts
export const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
  display_name: z.string().min(2).max(50),
  account_type: z.enum(['pet_owner', 'service_provider', 'vendor']),
  phone: z.string().regex(/^\+20[0-9]{10}$/).optional(),
});

export type SignupDto = z.infer<typeof SignupSchema>;  // Auto-generates the TS type!
```

| DTO File | What It Validates |
|----------|------------------|
| [signup.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/signup.dto.ts) | Email, password (8+ chars, uppercase, number), display name, account type, optional Egyptian phone |
| [login.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/login.dto.ts) | Email + password |
| [refresh-token.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/refresh-token.dto.ts) | refresh_token string |
| [password.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/password.dto.ts) | Forgot (email) + Reset (access_token + new_password) |
| [verify-email.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/verify-email.dto.ts) | Token + type literal "email" |
| [phone-otp.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/phone-otp.dto.ts) | Send OTP (phone) + Verify OTP (phone + token) |
| [update-profile.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/update-profile.dto.ts) | display_name, bio, avatar_url, location_city, notification prefs (all optional, at least 1 required) |
| [misc.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/dto/misc.dto.ts) | Logout, avatar upload MIME, delete account confirm, device token + platform |

### Swagger Files

These are **purely for documentation** — they have zero runtime effect:

| File | Purpose |
|------|---------|
| [auth.swagger.dto.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/swagger/auth.swagger.dto.ts) | `@ApiProperty` decorated classes that tell Swagger what the request bodies look like |
| [auth.swagger.schemas.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/swagger/auth.swagger.schemas.ts) | Example response bodies shown in Swagger UI |

> [!NOTE]
> **Why are there two DTO systems?** Zod DTOs do the actual validation. Swagger DTOs are purely visual — they make the Swagger UI show nice examples. It's a tradeoff for NestJS + Zod — if you used `class-validator` (NestJS default), one class would serve both purposes.

---

## 11. Common Layer — Shared Toolkit

### Guards (like your `middleware/auth.middleware.js`)

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [auth.guard.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/guards/auth.guard.ts) | `requireAuth` | Extracts Bearer token → calls `supabase.auth.getUser(token)` → fetches profile → checks `is_active`/`is_suspended` → attaches `request.user` |
| [roles.guard.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/guards/roles.guard.ts) | `requireAdmin` + `requireTier` | Reads `@Roles()` decorator metadata → checks if user has the required role |

**Key difference:** In Pulsify, `requireAuth` was a function. In NestJS, guards are **classes** with a `canActivate()` method that returns `true` (allow) or throws an exception (deny).

### Decorators (NEW concept — doesn't exist in Pulsify)

| File | What It Does |
|------|-------------|
| [current-user.decorator.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/decorators/current-user.decorator.ts) | `@CurrentUser()` — extracts `req.user` from the request (set by AuthGuard). In Pulsify you just used `req.user` directly. |
| [roles.decorator.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/decorators/roles.decorator.ts) | `@Roles('admin')` — attaches metadata to a route so `RolesGuard` knows what roles are required |

### Filters (like your `middleware/error.middleware.js`)

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [http-exception.filter.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/filters/http-exception.filter.ts) | `errorHandler` + `notFound` | Catches ALL exceptions globally, formats them as `{ status: "error", code, message, details }` |

### Interceptors (NEW concept)

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [response.interceptor.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/interceptors/response.interceptor.ts) | None — you manually `res.json()` every time | Automatically wraps ALL successful responses in `{ status: "success", data: <whatever the controller returned> }` |

### Pipes (like your `factories/validation.factory.js`)

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [zod-validation.pipe.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/pipes/zod-validation.pipe.ts) | `validate()` factory | Takes a Zod schema, runs `.parse(value)` on the request body/query/params. If invalid → throws `BadRequestException` with field-level errors |

### Types

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [auth.types.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/types/auth.types.ts) | None (JS has no types) | Defines `UserRole`, `AccountType`, `AuthUser` interface, and augments Express `Request` to include `user` |

### Utils

| File | Pulsify Equivalent | What It Does |
|------|-------------------|-------------|
| [appError.util.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/common/utils/appError.util.ts) | [errors.utils.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/utils/errors.utils.js) | Custom `AppError` class with `message`, `code`, `statusCode`, `details` |

---

## 12. Database Migrations

> [!IMPORTANT]
> **In Pulsify, your "schema" was defined in Mongoose Model files** (e.g., `user.model.js` had the `userSchema`). **In PetSpot, the schema is defined in SQL migration files** that run against PostgreSQL via Supabase.

| Migration File | What It Creates | Pulsify Equivalent |
|---------------|----------------|-------------------|
| [001_extensions_and_enums.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/001_extensions_and_enums.sql) | PostgreSQL extensions (`pgcrypto`, `postgis`, `pg_trgm`) + ALL enum types for the entire app | The `enum` fields in your Mongoose schemas |
| [002_auth_and_profiles.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/002_auth_and_profiles.sql) | `profiles`, `refresh_tokens`, `verification_requests` tables + RLS policies + triggers | `user.model.js` |
| [003_pet_profiles.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/003_pet_profiles.sql) | Pet profiles, photos, medical info tables | No Pulsify equivalent (new domain) |
| [004_social_and_threads.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/004_social_and_threads.sql) | Posts, comments, follows, reactions, communities | `follow.model.js`, `comment.model.js`, `like.model.js`, etc. |
| [005_matchmaking.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/005_matchmaking.sql) | Match pools, swipes, playdates, breeding inquiries | No Pulsify equivalent (new domain) |
| [006_messaging.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/006_messaging.sql) | Threads, messages, participants | `conversation.model.js`, `message.model.js` |
| [007_remaining_modules.sql](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/supabase/migrations/007_remaining_modules.sql) | Marketplace, services, health records, lost & found, admin, notifications | Various models across Pulsify |

> [!NOTE]
> **Row Level Security (RLS)** is a PostgreSQL feature that Supabase heavily uses. It means the database itself enforces access rules — e.g., "users can only update their own profile" is enforced *at the database level*, not just in your code. See migration 002, line 71-82.

---

## 13. Scripts & Docs

### [scripts/generate-api-docs.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/scripts/generate-api-docs.ts)
**Pulsify equivalent:** None — you maintained Postman collections manually.

This script:
1. Starts by fetching the OpenAPI JSON from your running server (`/api-docs-json`)
2. Parses every endpoint, its parameters, request bodies, and responses
3. Generates clean Markdown files per tag (e.g., `auth-api.md`, `health-api.md`)

Run it with: `npm run docs:generate` (requires the server to be running)

### Generated docs in `docs/api/`
- [auth-api.md](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/docs/api/auth-api.md) — Complete auth endpoint reference
- [health-api.md](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/docs/api/health-api.md) — Health check reference

---

## 14. Tests

The test directories (`tests/fixtures/`, `tests/integration/`, `tests/unit/`) are **all empty** — scaffolded for future use.

There are two **placeholder** spec files inside the auth module:
- [auth.controller.spec.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.controller.spec.ts) — Skeleton test for the controller
- [auth.service.spec.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.service.spec.ts) — Skeleton test for the service

Both just verify the class is defined. Pulsify had **extensive** test suites in `src/tests/` — PetSpot hasn't caught up yet.

---

## 15. Docker & Infrastructure

### [docker-compose.yml](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/docker-compose.yml)

| Service | Port | Purpose |
|---------|------|---------|
| **MinIO** | 9000/9001 | S3-compatible storage for local dev (replaces AWS S3) |
| **Redis** | 6379 | Caching + rate limiting (same as Pulsify) |

**Pulsify had:** Meilisearch + Redis. PetSpot has: MinIO + Redis (no search engine yet).

---

## 16. Pulsify ↔ PetSpot Concept Map

This is the complete mental translation table:

```mermaid
graph TB
    subgraph "Pulsify Concepts (You Know These)"
        P1[server.js]
        P2[app.js]
        P3[routes/auth.routes.js]
        P4[controllers/auth.controller.js]
        P5[services/auth.service.js]
        P6[repositories/user.repository.js]
        P7[models/user.model.js]
        P8[middleware/auth.middleware.js]
        P9[middleware/error.middleware.js]
        P10[factories/validation.factory.js]
        P11[utils/errors.utils.js]
        P12[config/db.js]
        P13[config/index.js]
    end

    subgraph "PetSpot Equivalents"
        N1[main.ts]
        N2[app.module.ts]
        N3["Decorators on controller<br/>(@Post, @Get, etc.)"]
        N4[auth.controller.ts]
        N5[auth.service.ts]
        N6["No repos!<br/>supabase.from('...')"]
        N7["SQL Migrations<br/>(supabase/migrations/)"]
        N8[guards/auth.guard.ts]
        N9[filters/http-exception.filter.ts]
        N10[pipes/zod-validation.pipe.ts]
        N11[utils/appError.util.ts]
        N12[supabase/supabase.service.ts]
        N13[config/env.ts]
    end

    P1 -.->|"becomes"| N1
    P2 -.->|"becomes"| N2
    P3 -.->|"becomes"| N3
    P4 -.->|"becomes"| N4
    P5 -.->|"becomes"| N5
    P6 -.->|"eliminated"| N6
    P7 -.->|"becomes"| N7
    P8 -.->|"becomes"| N8
    P9 -.->|"becomes"| N9
    P10 -.->|"becomes"| N10
    P11 -.->|"becomes"| N11
    P12 -.->|"becomes"| N12
    P13 -.->|"becomes"| N13
```

### The Layers, Side By Side

| Layer | Pulsify | PetSpot | What Changed |
|-------|---------|---------|-------------|
| **Entry** | `server.js` | `main.ts` | NestFactory instead of http.createServer |
| **App config** | `app.js` (manual middleware chain) | `app.module.ts` (declarative imports) | Middleware is now modules, filters, interceptors |
| **Routing** | `routes/*.routes.js` files | `@Controller` + `@Get/@Post` decorators | Routes are defined directly on controller methods |
| **Validation** | Joi + `validation.factory.js` | Zod + `zod-validation.pipe.ts` | Same idea, different library, applied via `@UsePipes` |
| **Auth check** | `requireAuth` middleware function | `AuthGuard` class + `@UseGuards` | Class with `canActivate()` instead of function with `next()` |
| **Controller** | Class with arrow function methods | Class with decorated methods | No try/catch, no manual res.json() |
| **Service** | Class with constructor injection (manual) | Class with constructor injection (automatic DI) | NestJS creates and injects dependencies for you |
| **Repository** | Separate file wrapping Mongoose queries | **GONE** — queries are inline in the service | `supabase.from('table').select(...)` replaces `Model.find(...)` |
| **Model/Schema** | Mongoose schema in JS files | SQL migration files | Schema defined in SQL, not JavaScript |
| **Error handling** | Custom error classes + Express error middleware | NestJS built-in exceptions + global filter | `throw new BadRequestException()` instead of `throw new BadRequestError()` |
| **Response format** | Manual `res.status(200).json(result)` | `ResponseInterceptor` wraps automatically | Just `return data` and it gets wrapped in `{ status, data }` |

---

> [!TIP]
> **Start here to build your intuition:** Read [auth.controller.ts](file:///e:/3%20Joe/2%20Gam3a/PetSpot/petspot-backend/src/auth/auth.controller.ts) side-by-side with [auth.routes.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/routes/auth.routes.js) + [auth.controller.js](file:///e:/3%20Joe/2%20Gam3a/PetSpot/Backend/src/controllers/auth.controller.js). You'll see the same logic expressed in two different styles. Once that clicks, the rest of the codebase will feel natural.
