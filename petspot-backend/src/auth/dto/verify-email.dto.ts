import { z } from 'zod';

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, { message: 'Token is required' }),
  type: z.literal('email'),
});

export type VerifyEmailDto = z.infer<typeof VerifyEmailSchema>;
