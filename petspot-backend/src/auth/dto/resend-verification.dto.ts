import { z } from 'zod';

export const ResendVerificationSchema = z.object({
  email: z.string().email({ message: 'Must be a valid email address' }),
});

export type ResendVerificationDto = z.infer<typeof ResendVerificationSchema>;
