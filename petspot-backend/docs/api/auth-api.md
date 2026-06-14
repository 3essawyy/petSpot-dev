# Auth API Reference

> Generated from OpenAPI spec - do not edit manually.
> Base URL: `/api/v1`

## Endpoints

---

### `POST /api/v1/auth/signup`
**Register a new user**

> Public - No authentication required

Creates a new user account. Supabase automatically sends a verification email. The account is functional, but `is_verified` remains false until verification is completed.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `email` | string | Yes | Valid email address | `"johndoe@example.com"` |
| `password` | string | Yes | Minimum 8 characters, at least one uppercase letter and one number | `"SecurePass1"` |
| `display_name` | string | Yes | 2-50 characters | `"John Doe"` |
| `account_type` | `pet_owner` \| `service_provider` \| `vendor` | Yes | Determines the role set assigned on creation | `"pet_owner"` |
| `phone` | string | No | Egyptian phone format: `+20` followed by 10 digits | `"+201234567890"` |

**201 - User created, verification email sent**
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

**400 - Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**409 - Email already registered**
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

> Public - No authentication required

Returns a short-lived `access_token` and a rotated `refresh_token`. Use the access token as `Authorization: Bearer <access_token>`.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `email` | string | Yes | Registered email address | `"johndoe@example.com"` |
| `password` | string | Yes | Account password | `"SecurePass1"` |

**200 - Login successful**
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

**400 - Validation error**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

**401 - Invalid credentials**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "INVALID_CREDENTIALS"
}
```

**403 - Account suspended or deleted**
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

> Public - No authentication required

Exchanges a valid refresh token for a new access token and refresh token pair. Discard the old tokens after this call.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `refresh_token` | string | Yes | Refresh token from login or a previous refresh | `"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."` |

**200 - New access and refresh tokens**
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

**401 - Invalid or expired refresh token**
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

> Public - No authentication required

Sends a password reset link to the provided email address. This endpoint always returns 200 to prevent email enumeration.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `email` | string | Yes | Email address to reset | `"johndoe@example.com"` |

**200 - Reset email requested**
```json
{
  "status": "success",
  "data": {
    "message": "Reset email sent if account exists"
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

---

### `POST /api/v1/auth/reset-password`
**Reset password using token from email link**

> Public - No authentication required

Applies a new password using the `access_token` extracted from the Supabase reset email link.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `access_token` | string | Yes | Access token extracted from the password-reset email link | `"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."` |
| `new_password` | string | Yes | Minimum 8 characters, at least one uppercase letter and one number | `"NewSecurePass2"` |

**200 - Password updated successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Password updated successfully"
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

**401 - Invalid or expired reset token**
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

> Public - No authentication required

Verifies a user's email using the `token_hash` from the Supabase verification email. Send the token hash as `token`.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `token` | string | Yes | The `token_hash` value from the verification email link | `"pkce_token_hash_from_email_link"` |
| `type` | `email` | Yes | Verification type | `"email"` |

**200 - Email verified successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Email verified successfully"
  }
}
```

**400 - Invalid or expired verification token**
```json
{
  "status": "error",
  "code": "HTTP_EXCEPTION",
  "message": "Validation failed"
}
```

---

### `POST /api/v1/auth/logout`
**Logout current session or all devices**

> Auth Required - `Authorization: Bearer <access_token>`

Signs out the current session. Set `all_devices: true` to invalidate sessions across every device and clear stored FCM device tokens.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `all_devices` | boolean | No | If true, invalidates all devices; defaults to false | `false` |

**200 - Logged out successfully**
```json
{
  "status": "success",
  "data": {
    "message": "Logged out successfully"
  }
}
```

**401 - No or invalid access token**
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

> Auth Required - `Authorization: Bearer <access_token>`

Sends an OTP via SMS to the provided Egyptian phone number.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `phone` | string | Yes | Egyptian phone: `+20` followed by 10 digits | `"+201234567890"` |

**200 - OTP sent**
```json
{
  "status": "success",
  "data": {
    "message": "OTP sent"
  }
}
```

**400 - Validation error or Supabase error**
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

### `POST /api/v1/auth/phone/verify-otp`
**Verify phone number with OTP**

> Auth Required - `Authorization: Bearer <access_token>`

Verifies the OTP received via SMS. On success, updates the profile with `phone` and sets `is_verified = true`.

**Request Body** (`application/json`):

| Field | Type | Required | Description | Example |
|-------|------|:--------:|-------------|---------|
| `phone` | string | Yes | Egyptian phone number | `"+201234567890"` |
| `token` | string | Yes | OTP received via SMS | `"123456"` |

**200 - Phone verified**
```json
{
  "status": "success",
  "data": {
    "message": "Phone verified successfully"
  }
}
```

**400 - Invalid or expired OTP**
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
