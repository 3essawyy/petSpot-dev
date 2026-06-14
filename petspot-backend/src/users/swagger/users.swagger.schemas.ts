/**
 * Shared OpenAPI response schema examples used across the Users controller.
 * Centralised here to keep the controller clean.
 */

// ─── Success wrapper shape ────────────────────────────────────────────────────
export const successWrap = (data: object) => ({
  status: 'success',
  data,
});

// ─── Standard error shapes ────────────────────────────────────────────────────
export const ValidationErrorSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'Validation failed',
  },
};

export const UnauthorizedSchema = {
  example: {
    status: 'error',
    code: 'HTTP_EXCEPTION',
    message: 'Invalid or expired token',
  },
};

// ─── User/profile response examples ──────────────────────────────────────────

export const MeResponseSchema = {
  example: successWrap({
    id: '550e8400-e29b-41d4-a716-446655440000',
    display_name: 'John Doe',
    bio: 'Passionate dog owner from Cairo 🐕',
    avatar_url: 'https://cdn.petspot.app/avatars/uuid/profile.jpg',
    account_type: 'pet_owner',
    roles: ['owner'],
    phone: '+201234567890',
    location_city: 'Cairo',
    is_verified: true,
    is_active: true,
    is_suspended: false,
    pet_count: 2,
    follower_count: 48,
    following_count: 31,
    notification_preferences: { push: true, email: true, sms: false },
    created_at: '2026-01-15T10:00:00.000Z',
    last_login_at: '2026-06-10T18:00:00.000Z',
  }),
};

export const AvatarUploadResponseSchema = {
  example: successWrap({
    upload_url:
      'https://your-bucket.supabase.co/storage/v1/object/sign/petspot-media/avatars/uuid/profile.jpeg?token=...',
    cdn_url: 'https://cdn.petspot.app/avatars/uuid/profile.jpeg',
    token: 'signed-token',
  }),
};

export const MessageResponseSchema = (message: string) => ({
  example: successWrap({ message }),
});
