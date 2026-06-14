# Users API Reference

> Generated from OpenAPI spec - do not edit manually.
> Base URL: `/api/v1`

## Endpoints

All Users endpoints require `Authorization: Bearer <access_token>`.

---

### `GET /api/v1/users/me`
**Get the authenticated user's profile**

Returns the full profile record from the `profiles` table for the current user.

**200 - Full profile object**
```json
{
  "status": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "display_name": "John Doe",
    "bio": "Passionate dog owner from Cairo",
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

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

**404 - Profile not found**

---

### `PATCH /api/v1/users/me`
**Update the authenticated user's profile**

Partially updates profile metadata. At least one field must be provided.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `display_name` | string | No | 2-50 characters | `"Jane Doe"` |
| `bio` | string | No | Maximum 500 characters | `"Passionate dog owner from Cairo"` |
| `avatar_url` | string | No | CDN URL of the uploaded avatar | `"https://cdn.petspot.app/avatars/uuid/profile.jpg"` |
| `location_city` | string | No | Maximum 100 characters | `"Cairo"` |
| `notification_preferences` | object | No | Optional `push`, `email`, and `sms` booleans | `{ "push": true, "email": true, "sms": false }` |

**200 - Updated profile**
```json
{
  "status": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "display_name": "Jane Doe",
    "bio": "Passionate dog owner from Cairo",
    "avatar_url": "https://cdn.petspot.app/avatars/uuid/profile.jpg",
    "account_type": "pet_owner",
    "roles": [
      "owner"
    ],
    "phone": "+201234567890",
    "location_city": "Cairo",
    "is_verified": true,
    "notification_preferences": {
      "push": true,
      "email": true,
      "sms": false
    },
    "updated_at": "2026-06-10T18:30:00.000Z"
  }
}
```

**400 - Validation error or no fields provided**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/users/me/avatar`
**Get a pre-signed URL to upload an avatar**

Returns a signed upload URL and final CDN URL. Upload the image binary to `upload_url`, then call `PATCH /users/me` with `avatar_url` set to `cdn_url`.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `mime_type` | `image/jpeg` \| `image/webp` \| `image/png` | Yes | MIME type of the image to upload | `"image/jpeg"` |

**200 - Signed upload URL and CDN URL**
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

**400 - Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `POST /api/v1/users/me/device-token`
**Register an FCM device token**

Stores a Firebase Cloud Messaging device token in the user's profile. It upserts by token, so it is safe to call repeatedly.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `token` | string | Yes | FCM device registration token | `"fcm-device-registration-token-here"` |
| `platform` | `ios` \| `android` \| `web` | Yes | Device platform | `"android"` |

**200 - Device token registered**
```json
{
  "status": "success",
  "data": {
    "message": "Device token registered"
  }
}
```

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `DELETE /api/v1/users/me/device-token`
**Remove an FCM device token**

Removes a specific FCM token from the profile.

**Query Parameters:**

| Name | Required | Description | Example |
|------|:--------:|-------------|---------|
| `token` | Yes | The FCM token to remove | `"fcm-device-registration-token-here"` |

**200 - Device token removed**
```json
{
  "status": "success",
  "data": {
    "message": "Device token removed"
  }
}
```

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```

---

### `DELETE /api/v1/users/me/account`
**Soft-delete account**

Sets `is_active = false` and `deleted_at = now()` on the profile. The account has a 30-day recovery window before permanent deletion.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `confirm` | boolean | Yes | Must be exactly `true` | `true` |

**200 - Account scheduled for deletion**
```json
{
  "status": "success",
  "data": {
    "message": "Account scheduled for deletion. You have 30 days to recover."
  }
}
```

**400 - Missing or invalid confirm field**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**401 - Unauthorized**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Invalid or expired token"
}
```
