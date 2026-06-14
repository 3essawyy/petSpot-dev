/**
 * Swagger DTO classes for the Users module.
 *
 * These classes are ONLY used for API documentation (Swagger/OpenAPI).
 * They do NOT replace the Zod schemas used for runtime validation.
 * Naming convention: <Name>ApiDto
 */
import { ApiProperty } from '@nestjs/swagger';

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
    description: 'CDN URL of the uploaded avatar. Upload first via POST /users/me/avatar.',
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
