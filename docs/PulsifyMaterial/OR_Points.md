# Backlog: Pulsify Architecture Improvements

Based on the comparison with your friend's NestJS setup, here is a prioritized task list of improvements to bring the Pulsify Express.js backend up to an enterprise-grade standard.

- `[ ]` **Implement Graceful Shutdowns**
  - Add `SIGINT` and `SIGTERM` listeners in `server.js`
  - Ensure Mongoose connections are safely closed
  - Ensure Express server stops accepting new requests before exiting

- `[ ]` **Add Docker Compose for Local Development**
  - Create `docker-compose.yml` in the root directory
  - Configure a local MongoDB development container
  - (Optional) Configure a Redis container for future caching needs
  - Ensure developers do not need local database installations

- `[ ]` **Add ESLint Code Quality Checks**
  - Install `eslint` and typical node plugins
  - Create an `.eslintrc.json` file with strict rules
  - Add a lint script to `package.json` to catch formatting/style issues

- `[ ]` **Generate Automated Swagger API Documentation**
  - Install `swagger-ui-express` and `swagger-jsdoc`
  - Setup a route (e.g. `/api-docs`) to serve the UI
  - Add JSDoc annotations to controllers/routes to auto-generate the documented schemas

- `[ ]` **Refactor to Domain-Driven Structure**
  - Move away from grouping all `controllers` and `services` in massive root folders.
  - Group files by feature (For example, group track-related code into `src/tracks/` folder containing `track.controller.js`, `track.service.js`, `track.routes.js`, etc.)

- `[ ]` **Plan API Contracts First (AI-Assisted)**
  - Establish a workflow to design JSON request/response formats and error schemas (using AI like Gemini or manually) *before* writing the API code.
  - Formalize these inside your existing Postman Workspace with exact parameter descriptions.

- `[ ]` **Standardize API Response Structure (The Envelope Pattern)**
  - Refactor all controllers (like `track.controller.js`) to stop returning raw objects/arrays (`res.status(200).json(track)`).
  - Create a utility function (e.g., `sendSuccess(res, data, code = 200)`) and use it globally to wrap responses in `{ status: 'success', data: ... }`.
  - Ensure the global error handling middleware in Express wraps errors in `{ status: 'error', message: err.message, code: ... }`.

- `[ ]` **Refactor S3 Object Naming and Storage**
  - Stop using `originalname` during S3 uploads to prevent security/encoding bugs; switch to UUIDs (e.g. `uuidv4().jpg`).
  - Restructure bucket into `/assets` (global), `/users/{id}` (avatars/banners), and `/tracks/{id}` (audio/artwork).

- `[ ]` **(Long-term) Implement Redis for Caching and Background Jobs**
  - **Why:** In streaming, Redis is vital. Use it to cache popular track metadata/playlists to drastically reduce MongoDB reads.
  - Use it as a message broker for background queues (like processing audio conversions with `fluent-ffmpeg` off the main thread).
  - Use it to buffer high-volume analytics (like play-history tracking) before batch-writing to the database.

- `[ ]` **(Long-term) Integrate Firebase**
  - **Why:** If Pulsify has (or will have) client mobile apps, add Firebase Cloud Messaging (FCM) for push notifications (e.g., "A user you follow uploaded a track").
  - Consider Firebase App Check to prevent bots from artificially inflating streaming counts or scraping audio assets.

- `[ ]` **(Long-term) Migrate to TypeScript**
  - Install `typescript`, `ts-node`, and `@types/express`
  - Gradually convert `.js` files to `.ts` to benefit from strong typing and compile-time error checking.
