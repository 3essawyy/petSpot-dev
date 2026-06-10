/**
 * Swagger DTO classes for the Auth module.
 *
 * These classes are ONLY used for API documentation (Swagger/OpenAPI).
 * They do NOT replace the Zod schemas used for runtime validation.
 * Naming convention: <Name>ApiDto
 */
import { ApiProperty } from '@nestjs/swagger';

// ─── Signup ──────────────────────────────────────────────────────────────────

export class SignupApiDto {
  @ApiProperty({ example: 'johndoe@example.com', description: 'Valid email address' })
  email: string;

  @ApiProperty({
    example: 'SecurePass1',
    description: 'Minimum 8 characters, at least one uppercase letter and one number',
  })
  password: string;

  @ApiProperty({ example: 'John Doe', description: '2–50 characters', minLength: 2, maxLength: 50 })
  display_name: string;

  @ApiProperty({
    example: 'pet_owner',
    enum: ['pet_owner', 'service_provider', 'vendor'],
    description: 'Account type determines the user role set assigned on creation',
  })
  account_type: string;

  @ApiProperty({
    example: '+201234567890',
    required: false,
    description: 'Egyptian phone format: +20 followed by 10 digits',
  })
  phone?: string;
}

// ─── Login ───────────────────────────────────────────────────────────────────

export class LoginApiDto {
  @ApiProperty({ example: 'johndoe@example.com' })
  email: string;

  @ApiProperty({ example: 'SecurePass1' })
  password: string;
}

// ─── Refresh Token ───────────────────────────────────────────────────────────

export class RefreshTokenApiDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Refresh token received from login or previous refresh',
  })
  refresh_token: string;
}

// ─── Forgot Password ─────────────────────────────────────────────────────────

export class ForgotPasswordApiDto {
  @ApiProperty({ example: 'johndoe@example.com' })
  email: string;
}

// ─── Reset Password ──────────────────────────────────────────────────────────

export class ResetPasswordApiDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'The access_token extracted from the Supabase password-reset email link (query param)',
  })
  access_token: string;

  @ApiProperty({
    example: 'NewSecurePass2',
    description: 'Minimum 8 characters, at least one uppercase letter and one number',
  })
  new_password: string;
}

// ─── Verify Email ────────────────────────────────────────────────────────────

export class VerifyEmailApiDto {
  @ApiProperty({
    example: 'pkce_token_hash_from_email_link',
    description: 'The token_hash value from the Supabase verification email link',
  })
  token: string;

  @ApiProperty({ example: 'email', enum: ['email'] })
  type: 'email';
}

// ─── Logout ──────────────────────────────────────────────────────────────────

export class LogoutApiDto {
  @ApiProperty({
    example: false,
    required: false,
    default: false,
    description: 'If true, invalidates sessions on ALL devices. Defaults to false (current session only).',
  })
  all_devices?: boolean;
}

// ─── Update Profile ──────────────────────────────────────────────────────────

export class NotificationPreferencesApiDto {
  @ApiProperty({ example: true, required: false })
  push?: boolean;

  @ApiProperty({ example: true, required: false })
  email?: boolean;

  @ApiProperty({ example: false, required: false })
  sms?: boolean;
}

export class UpdateProfileApiDto {
  @ApiProperty({ example: 'Jane Doe', required: false, minLength: 2, maxLength: 50 })
  display_name?: string;

  @ApiProperty({ example: 'Passionate dog owner from Cairo 🐕', required: false, maxLength: 500 })
  bio?: string;

  @ApiProperty({
    example: 'https://cdn.petspot.app/avatars/uuid/profile.jpg',
    required: false,
    description: 'CDN URL of the uploaded avatar. Upload first via POST /auth/upload-avatar.',
  })
  avatar_url?: string;

  @ApiProperty({ example: 'Cairo', required: false })
  location_city?: string;

  @ApiProperty({ type: NotificationPreferencesApiDto, required: false })
  notification_preferences?: NotificationPreferencesApiDto;
}

// ─── Avatar Upload ───────────────────────────────────────────────────────────

export class AvatarUploadApiDto {
  @ApiProperty({
    example: 'image/jpeg',
    enum: ['image/jpeg', 'image/webp', 'image/png'],
    description: 'MIME type of the image to be uploaded',
  })
  mime_type: string;
}

// ─── Phone OTP ───────────────────────────────────────────────────────────────

export class SendPhoneOtpApiDto {
  @ApiProperty({ example: '+201234567890', description: 'Egyptian phone: +20 followed by 10 digits' })
  phone: string;
}

export class VerifyPhoneOtpApiDto {
  @ApiProperty({ example: '+201234567890' })
  phone: string;

  @ApiProperty({ example: '123456', description: '4–10 character OTP received via SMS' })
  token: string;
}

// ─── Device Token ────────────────────────────────────────────────────────────

export class DeviceTokenApiDto {
  @ApiProperty({ example: 'fcm-device-registration-token-here', description: 'FCM device registration token' })
  token: string;

  @ApiProperty({ example: 'android', enum: ['ios', 'android', 'web'] })
  platform: string;
}

// ─── Delete Account ──────────────────────────────────────────────────────────

export class DeleteAccountApiDto {
  @ApiProperty({
    example: true,
    description: 'Must be exactly true to confirm account deletion',
  })
  confirm: true;
}
