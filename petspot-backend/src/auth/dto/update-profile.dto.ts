import { z } from 'zod';

export const UpdateProfileSchema = z
  .object({
    display_name: z
      .string()
      .min(2, { message: 'Display name must be at least 2 characters' })
      .max(50, { message: 'Display name must be at most 50 characters' })
      .optional(),

    bio: z.string().max(500, { message: 'Bio must be at most 500 characters' }).optional(),

    avatar_url: z.string().url({ message: 'avatar_url must be a valid URL' }).optional(),

    location_city: z
      .string()
      .max(100, { message: 'Location city must be at most 100 characters' })
      .optional(),

    notification_preferences: z
      .object({
        push: z.boolean().optional(),
        email: z.boolean().optional(),
        sms: z.boolean().optional(),
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;
