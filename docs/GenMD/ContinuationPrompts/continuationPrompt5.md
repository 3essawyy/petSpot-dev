# PetSpot Continuation Prompt 5

We are building **PetSpot**, a comprehensive pet-centric platform (Matchmaking, Social Feed, Services, Marketplace, Lost & Found, Health Tracking).
The backend uses **NestJS** (Domain-Driven Design) + **Supabase** (PostgreSQL + Auth) + **AWS S3/CloudFront**.
The frontend will use **Next.js (App Router)** + **Tailwind CSS** + **shadcn/ui**.

## What we have completed recently:

1. **API Documentation Update:**
   - Separated the generated Swagger docs into `auth-api.md` and `users-api.md` to reflect the recent backend `auth` and `users` module split accurately. The stale profile endpoints were removed from the auth docs.

2. **Frontend Planning & Alignment:**
   - We shifted focus to the frontend and discussed the first UI milestones.
   - We agreed to focus on the Login and Signup screens first to establish a solid foundation with visible results.
   - We decided on **Option C**: Build both `/login` and `/signup` early, using a signup component as the visual foundation and creating a matching login variant beside it.
   - We established that we want a premium, "wow factor" UI and will achieve this by directly using high-quality components from **21st.dev**.
   - The user has selected a specific signup component from 21st.dev to start with: [Signup 1](https://21st.dev/community/components/shadcnblockscom/signup-1/default).

## What needs to be done next:

1. **Frontend Setup (Immediate Priority):**
   - Scaffold the Next.js App Router project in the `petspot-frontend` folder (which is currently just a placeholder).
   - Install and configure Tailwind CSS.
   - Initialize `shadcn/ui`.

2. **Implement Auth Screens (Login & Signup):**
   - Install the chosen 21st.dev component using the provided command: 
     `npx shadcn@latest add https://21st.dev/r/shadcnblockscom/signup-1` 
     *(Note: This component likely also requires `react-icons` as a dependency).*
   - Create the `/signup` and `/login` routes in Next.js.
   - Integrate the `Signup1` component into the signup route and adapt it for PetSpot's branding and form fields.
   - Create a corresponding, visually consistent login variant for the `/login` route.

3. **Backend Integration:**
   - Wire up the new frontend login and signup forms to the NestJS backend APIs.
   - Handle auth token storage and basic routing logic (e.g. redirecting to the profile page after successful authentication).

**IMPORTANT INSTRUCTION TO AGENT:** As previously agreed, explain the frontend concepts step-by-step to the user, as this is their first time with modern frontend development. Keep them involved in the process of wiring the components to the API rather than just dumping the completed code.
