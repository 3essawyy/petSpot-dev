import { z } from 'zod';

// ── Schema ──────────────────────────────────────────────────────────────────
export const UpdateProfileSchema = z
  .object({
    display_name: z.string().min(2).max(50).optional(),
    bio: z.string().max(500).optional(),
    avatar_url: z.string().url({ message: 'avatar_url must be a valid URL' }).optional(),
    location_city: z.string().max(100).optional(),
    notification_preferences: z
      .object({
        push_enabled: z.boolean().optional(),
        email_enabled: z.boolean().optional(),
        sms_enabled: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

// ── Inferred TypeScript type ─────────────────────────────────────────────────
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;
