# PetSpot Continuation Prompt 4

We are building **PetSpot**, a comprehensive pet-centric platform (Matchmaking, Social Feed, Services, Marketplace, Lost & Found, Health Tracking).
The backend uses **NestJS** (Domain-Driven Design) + **Supabase** (PostgreSQL + Auth) + **AWS S3/CloudFront**.
The frontend will use **Next.js (App Router)** + **Tailwind CSS** + **shadcn/ui**.

## What we have completed:

1. **Architecture & Foundation:** NestJS with global `HttpExceptionFilter`, `ResponseInterceptor`, `ZodValidationPipe`, `AuthGuard`, `RolesGuard`, `@CurrentUser()`, `@Roles()` decorators. All in `src/common/`.

2. **Auth & Users Module Refactor — COMPLETE:**
   The original monolithic `AuthService` and `AuthController` have been successfully split into two distinct modules to enforce the Single Responsibility Principle:
   - **`auth` module**: Handles identity, signup, login, refresh tokens, OTPs, and password resets.
   - **`users` module**: Handles the human user's profile metadata (display name, avatar, bio, city) and FCM device tokens.
   - Both modules correctly read/write from the same `profiles` table in Supabase. The database schema (and existing migration files) did not need to change to support this split.

3. **Database Schema:** 7 migration files pushed to remote Supabase project `jizlcbvievtkvgsjumkp`. The schema is stable.

4. **API Documentation:**
   - Swagger UI at `http://localhost:3000/api-docs` (rich, interactive, `persistAuthorization: true`)
   - The backend compiles and lints with zero errors.

## What needs to be done next:

1. **Frontend Architecture Alignment (Current Priority)**
   - We are pivoting from purely backend development to standing up the frontend for the Auth and Users modules.
   - The agreed-upon stack is: **Next.js (App Router) + Tailwind CSS + shadcn/ui**.
   - The user's goal is to build out the UI for Login, Signup, and Profile management, connecting them to the newly refactored NestJS backend APIs.
   - **IMPORTANT INSTRUCTION TO AGENT:** Do NOT execute scaffolding commands (like `create-next-app`) or write frontend code immediately. Have a chat with the user first to ensure total alignment on the project structure, design aesthetics (the user wants "wow factor" and premium feel, possibly using 21st.dev components), and exact steps before proceeding.

2. **Testing Auth & Users (Frontend to Backend)**
   - Once the frontend is scaffolded, build the flows and connect them to the backend API.
   - End-to-end test the signup -> profile update flow.

3. **Pet Profiles Module (Module 1) — Future Backend Priority**
   - After the Auth/Users frontend is complete and tested, return to the backend to build the Pet Profiles module (`src/pets/`).
   - Business logic: breed validation, postGIS location tracking, visibility enforcement.
