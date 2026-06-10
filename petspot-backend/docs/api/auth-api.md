# Auth API Reference

> Generated from OpenAPI spec — do not edit manually.
> Base URL: `/api/v1`

## Endpoints
---

### `POST /api/v1/auth/signup`
**Register a new user**

> 🔓 **Public** — No authentication required

Creates a new user account. Supabase automatically sends a verification email. The account is functional but `is_verified` will be false until the email is confirmed.

**✅ 201 — User created — verification email sent**
```json
{
  "status": "success",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "johndoe@example.com",
      "display_name": "John Doe"
    },
    "message": "Verification email sent. Please check your inbox."
  }
}
```

**⚠️ 400 — Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 409 — Email already registered**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "EMAIL_ALREADY_EXISTS"
}
```

---

### `POST /api/v1/auth/login`
**Login with email and password**

> 🔓 **Public** — No authentication required

Returns a short-lived **access_token** (valid ~1 hour, managed by Supabase) and a **refresh_token** (valid 7 days). Store both securely. Use the access_token as `Authorization: Bearer <token>`.

**✅ 200 — Login successful — returns tokens and user info**
```json
{
  "status": "success",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_at": 1718100000,
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "johndoe@example.com",
      "display_name": "John Doe",
      "roles": [
        "owner"
      ],
      "account_type": "pet_owner"
    }
  }
}
```

**⚠️ 400 — Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Invalid credentials**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "INVALID_CREDENTIALS"
}
```

**⚠️ 403 — Account suspended or deleted**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "ACCOUNT_SUSPENDED"
}
```

---

### `POST /api/v1/auth/refresh`
**Refresh an access token**

> 🔓 **Public** — No authentication required

Exchanges a valid refresh_token for a new access_token + refresh_token pair. Supabase rotates the refresh token on every call (refresh token rotation). Discard the old tokens after calling this endpoint.

**✅ 200 — New access and refresh tokens**
```json
{
  "status": "success",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...(new)",
    "expires_at": 1718200000
  }
}
```

**⚠️ 401 — Invalid or expired refresh token**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/forgot-password`
**Request a password reset email**

> 🔓 **Public** — No authentication required

Sends a password reset link to the provided email address. **Always returns 200** regardless of whether the email exists — this prevents email enumeration attacks. The reset link is valid for 1 hour.

**✅ 200 — Always returns success (anti-enumeration)**
```json
{
  "status": "success",
  "data": {
    "message": "Reset email sent if account exists"
  }
}
```

**⚠️ 400 — Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

---

### `POST /api/v1/auth/reset-password`
**Reset password using token from email link**

> 🔓 **Public** — No authentication required

Applies a new password using the `access_token` extracted from the Supabase reset email link. The link looks like: `https://your-app.com/auth/reset-password#access_token=<token>`. Extract the `access_token` fragment and send it here.

**✅ 200 — Password updated successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Password updated successfully"
  }
}
```

**⚠️ 400 — Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Invalid or expired reset token**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/verify-email`
**Verify email address via OTP token**

> 🔓 **Public** — No authentication required

Verifies the user's email using the `token` from the Supabase verification email. The email contains a link like: `https://your-app.com/auth/verify?token_hash=<token>&type=email`. Extract `token_hash` as the `token` field.

**✅ 200 — Email verified successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Email verified successfully"
  }
}
```

**⚠️ 400 — Invalid or expired verification token**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

---

### `POST /api/v1/auth/logout`
**Logout current session (or all devices)**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Signs out the current session. Set `all_devices: true` to invalidate all active sessions across every device and also clear all stored FCM device tokens from the profile.

**Parameters:**

| Name | In | Required | Description | Example |
|------|----|---------:|-------------|--------|
| `authorization` | header | ✅ |  |  |

**✅ 200 — Logged out successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Logged out successfully"
  }
}
```

**⚠️ 401 — No or invalid access token**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `GET /api/v1/auth/me`
**Get the authenticated user's profile**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Returns the full profile record from the `profiles` table for the currently authenticated user.

**✅ 200 — Full profile object**
```json
{
  "status": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "display_name": "John Doe",
    "bio": "Passionate dog owner from Cairo 🐕",
    "avatar_url": "https://cdn.petspot.app/avatars/uuid/profile.jpg",
    "account_type": "pet_owner",
    "roles": [
      "owner"
    ],
    "phone": "+201234567890",
    "location_city": "Cairo",
    "is_verified": true,
    "is_active": true,
    "is_suspended": false,
    "pet_count": 2,
    "follower_count": 48,
    "following_count": 31,
    "notification_preferences": {
      "push": true,
      "email": true,
      "sms": false
    },
    "created_at": "2026-01-15T10:00:00.000Z",
    "last_login_at": "2026-06-10T18:00:00.000Z"
  }
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

**⚠️ 404 — Profile not found (edge case — profile row missing)**

---

### `PATCH /api/v1/auth/me`
**Update the authenticated user's profile**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Partially updates the profile. At least one field must be provided. All fields are optional.

**✅ 200 — Updated profile**
```json
{
  "status": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "display_name": "John Doe",
    "bio": "Passionate dog owner from Cairo 🐕",
    "avatar_url": "https://cdn.petspot.app/avatars/uuid/profile.jpg",
    "account_type": "pet_owner",
    "roles": [
      "owner"
    ],
    "phone": "+201234567890",
    "location_city": "Cairo",
    "is_verified": true,
    "is_active": true,
    "is_suspended": false,
    "pet_count": 2,
    "follower_count": 48,
    "following_count": 31,
    "notification_preferences": {
      "push": true,
      "email": true,
      "sms": false
    },
    "created_at": "2026-01-15T10:00:00.000Z",
    "last_login_at": "2026-06-10T18:00:00.000Z"
  }
}
```

**⚠️ 400 — Validation error or no fields provided**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/upload-avatar`
**Get a pre-signed URL to upload an avatar**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Returns a signed upload URL for Supabase Storage and the final CDN URL. **Workflow:** Call this → PUT the image binary to `upload_url` → call PATCH /auth/me with `avatar_url` set to `cdn_url`.

**✅ 200 — Signed upload URL + CDN URL**
```json
{
  "status": "success",
  "data": {
    "upload_url": "https://your-bucket.supabase.co/storage/v1/object/sign/petspot-media/avatars/uuid/profile.jpeg?token=...",
    "cdn_url": "https://cdn.petspot.app/avatars/uuid/profile.jpeg",
    "token": "signed-token"
  }
}
```

**⚠️ 400 — Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/phone/send-otp`
**Send a phone OTP for verification**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Sends a 6-digit OTP via SMS to the provided Egyptian phone number. Required for Service Providers.

**✅ 200 — OTP sent**
```json
{
  "status": "success",
  "data": {
    "message": "OTP sent"
  }
}
```

**⚠️ 400 — Validation error or Supabase error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/phone/verify-otp`
**Verify phone number with OTP**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Verifies the OTP received via SMS. On success, updates the profile with `phone` and sets `is_verified = true`.

**✅ 200 — Phone verified**
```json
{
  "status": "success",
  "data": {
    "message": "Phone verified successfully"
  }
}
```

**⚠️ 400 — Invalid or expired OTP**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/auth/device-token`
**Register an FCM device token for push notifications**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Stores the Firebase Cloud Messaging device token in the user's profile. Called by the mobile app after FCM registration. Upserts by token — safe to call on every app launch.

**✅ 200 — Device token registered**
```json
{
  "status": "success",
  "data": {
    "message": "Device token registered"
  }
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `DELETE /api/v1/auth/device-token`
**Remove an FCM device token**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Removes a specific FCM token from the profile. Call this when logging out from a specific device.

**Parameters:**

| Name | In | Required | Description | Example |
|------|----|---------:|-------------|--------|
| `token` | query | ✅ | The FCM token to remove |  |

**✅ 200 — Device token removed**
```json
{
  "status": "success",
  "data": {
    "message": "Device token removed"
  }
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `DELETE /api/v1/auth/account`
**Soft-delete account (recoverable within 30 days)**

> 🔒 **Auth Required** — `Authorization: Bearer <access_token>`

Sets `is_active = false` and `deleted_at = now()` on the profile. The account is not immediately purged — there is a 30-day recovery window. **This action cannot be undone after 30 days.**

**✅ 200 — Account scheduled for deletion**
```json
{
  "status": "success",
  "data": {
    "message": "Account scheduled for deletion. You have 30 days to recover."
  }
}
```

**⚠️ 400 — Missing or invalid confirm field**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**⚠️ 401 — Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```
