# Auth Module — Testing Workflow

> **Prerequisites:** Server must be running (`npm run dev`) on `http://localhost:3000`

---

## Tool 1 — Swagger UI (Quick Sanity Check)

**URL:** `http://localhost:3000/api-docs`

Use this to visually confirm the docs are correct and do quick one-off requests.

### Steps:
1. Open the URL in a browser
2. Confirm all 15 Auth endpoints appear under the **Auth** tag
3. Expand `POST /auth/signup` → verify the request body schema shows all 5 fields with examples
4. Click the **Authorize 🔓** button (top right)
5. After login (Step 2 below), paste the `access_token` here → click **Authorize**
6. Now any 🔒 locked endpoint will automatically include the Bearer token

---

## Tool 2 — Postman (Full Testing Sequence)

### Setup
1. Open Postman
2. **Import** → select `docs/api/PetSpot_Auth.postman_collection.json`
3. Create a new **Environment** called `PetSpot Local` with one variable:
   - `baseUrl` = `http://localhost:3000/api/v1`
4. Select that environment from the top-right dropdown

### Test Sequence (run in this exact order)

---

#### ✅ Test 1 — Signup
**Request:** `01 — Signup`

**Before sending:** Change the email to something fresh (the test email may already exist).

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **201** | | |
| Body has `user.id`, `user.email`, `display_name` | | |
| Message: "Verification email sent..." | | |

**Also verify:**
- Go to **Supabase Dashboard → Authentication → Users** → new user appears with email `unconfirmed`

**Failure cases to test:**
- Send with `email: "notanemail"` → expect **400** with `errors` array
- Send again with same email → expect **409** `EMAIL_ALREADY_EXISTS`
- Send with `password: "short"` (less than 8 chars, no uppercase) → expect **400**
- Send with `phone: "01234567890"` (missing `+20`) → expect **400**

---

#### ✅ Test 2 — Login
**Request:** `02 — Login`

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| Body has `access_token`, `refresh_token`, `expires_at` | | |
| Body has `user.id`, `user.email`, `user.roles: ["owner"]` | | |
| Postman env `accessToken` auto-saved by test script | | Check environment variables tab |
| Postman env `refreshToken` auto-saved | | |
| Postman env `userId` auto-saved | | |

**Failure cases to test:**
- Wrong password → expect **401** `INVALID_CREDENTIALS`
- Non-existent email → expect **401** `INVALID_CREDENTIALS`

---

#### ✅ Test 3 — Get My Profile
**Request:** `07 — Get My Profile (GET /me)`

> The `Authorization` header is pre-filled with `{{accessToken}}` — it uses the saved token automatically.

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| `is_verified: false` (email not confirmed yet) | | Normal |
| `is_active: true` | | |
| `pet_count: 0` | | |
| `roles: ["owner"]` | | |

**Failure cases to test:**
- Remove the `Authorization` header → expect **401**
- Use an invalid token (edit it) → expect **401**

---

#### ✅ Test 4 — Update Profile
**Request:** `08 — Update My Profile (PATCH /me)`

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| `display_name` updated in response | | |
| `bio` updated in response | | |
| `location_city` updated in response | | |

**Failure cases to test:**
- Send empty body `{}` → expect **400** "At least one field must be provided"
- Send `display_name: "x"` (1 char, below min 2) → expect **400**
- Send `bio` with 501+ chars → expect **400**

---

#### ✅ Test 5 — Refresh Token
**Request:** `03 — Refresh Token`

> Body pre-filled with `{{refreshToken}}`.

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| New `access_token` (different from old) | | |
| New `refresh_token` (Supabase rotates it) | | |
| Postman env tokens auto-updated by test script | | |

**Failure cases to test:**
- Use old refresh token after it was rotated → expect **401**

---

#### ✅ Test 6 — Upload Avatar (Presigned URL)
**Request:** `09 — Upload Avatar`

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| `upload_url` is a long signed Supabase Storage URL | | |
| `cdn_url` is formatted with the CDN domain (or same URL if no CloudFront configured) | | |
| `token` is present | | |

> **Note:** You don't need to actually upload to test the endpoint. The presigned URL generation is what's being validated.

---

#### ✅ Test 7 — Forgot Password
**Request:** `04 — Forgot Password`

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** (always) | | |
| Message: "Reset email sent if account exists" | | |

**Also test with a non-existent email** — should still return **200** (anti-enumeration).

---

#### ✅ Test 8 — Register Device Token
**Request:** `12 — Register Device Token`

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| Message: "Device token registered" | | |

**Verify in Supabase:**
- Go to **Table Editor → profiles** → find your user → `device_tokens` column should contain an array with your token

**Call it twice with the same token** — should still return **200** (upsert, not duplicate).

---

#### ✅ Test 9 — Remove Device Token
**Request:** `13 — Remove Device Token`

> Uses query param `?token=fcm-device-registration-token-here` — update this to match what you registered.

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| Message: "Device token removed" | | |

**Verify in Supabase:** `device_tokens` array should be empty again.

---

#### ✅ Test 10 — Logout (current session)
**Request:** `14 — Logout` (with `all_devices: false`)

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| Message: "Logged out successfully" | | |

**Immediately after logout, run Test 3 (GET /me) again:**
- Expect **401** — the access token should be invalidated

---

#### ✅ Test 11 — Logout All Devices
**Login again first** (Test 2), then send Logout with `"all_devices": true`.

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| `device_tokens` cleared in Supabase `profiles` table | | |

---

#### ⚠️ Test 12 — Delete Account (LAST — be careful)
**Request:** `15 — Delete Account`

> Only run this on a throwaway test account.

| Expected | Actual | Notes |
|----------|--------|-------|
| Status: **200** | | |
| Message: "Account scheduled for deletion..." | | |

**Verify in Supabase:** `profiles` table → `is_active = false`, `deleted_at` is set.

**Then try to login with the same account** → expect **403** `ACCOUNT_DELETED`.

**Failure cases:**
- Send `{ "confirm": false }` → expect **400** (must be exactly `true`)
- Send `{}` → expect **400**

---

## Tool 3 — Supabase Dashboard (Database Verification)

Use this in parallel while testing to confirm DB state.

**URL:** Your Supabase project dashboard → Table Editor

| Table | What to check |
|-------|--------------|
| `auth.users` | New users appear after signup |
| `profiles` | Profile row auto-created, `display_name`, `roles`, `account_type` correct |
| `profiles.device_tokens` | Updated after register/remove device token |
| `profiles.is_active` | `false` after delete account |
| `profiles.deleted_at` | Timestamp set after delete account |
| `profiles.last_login_at` | Updates on every login |

---

## Regenerate Docs After Changes

After any backend changes, while the server is running:

```bash
npm run docs:generate
```

This updates `docs/api/auth-api.md` (and any other module files) from the live OpenAPI spec.
