# PetSpot

A social platform for pet owners: pet profiles, a social feed, swipe-based matchmaking and real-time chat.

**Live:** https://www.myssoft.tech/

## Features

- **Accounts:** email sign-up with verification, password reset, Google sign-in, JWT access tokens with refresh-token rotation.
- **Pets and social feed:** pet profiles, posts and media uploads to S3-compatible storage.
- **Matchmaking:** swipe on other pets, filter by species and gender, ranked by a custom compatibility score.
- **Chat:** real-time messaging over WebSockets with persistence, typing indicators and unread counts.

## Stack

| Layer | Technologies |
|---|---|
| Backend | Node.js (TypeScript), TypeORM, Zod, Socket.IO, Swagger |
| Frontend | Next.js, React, Tailwind CSS |
| Data | PostgreSQL with PostGIS, S3 (MinIO locally) |
| Testing | Jest, Vitest, Playwright |

## Project layout

```text
petspot-backend/    REST API and WebSocket gateway
petspot-frontend/   Next.js web app
petspot-test/       Playwright end-to-end tests
```

## Run locally

Requires Node.js and Docker.

Create `petspot-backend/.env` with two secrets of at least 32 characters each:

```ini
JWT_SECRET=
JWT_REFRESH_SECRET=
DATABASE_PORT=54321
AWS_ENDPOINT=http://localhost:9000
AWS_FORCE_PATH_STYLE=true
AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
```

Create `petspot-frontend/.env.local`:

```ini
API_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
```

Start the backend:

```bash
cd petspot-backend
npm install
docker compose up -d
npm run migration:run
npm run dev
```

The API runs on port 3001, with Swagger docs at `http://localhost:3001/api-docs`. Create the `petspot-media` bucket in the MinIO console (`http://localhost:9001`) before uploading media.

Start the frontend in a second terminal:

```bash
cd petspot-frontend
npm install
npm run dev
```

The app runs at `http://127.0.0.1:3000`.

## Tests

```bash
cd petspot-backend && npm test
cd petspot-frontend && npm test
cd petspot-test && npm install && npm test
```

The end-to-end tests need both servers running.
