import { z } from 'zod';

// ── Schema ──────────────────────────────────────────────────────────────────
export const SignupSchema = z.object({
  email: z.string().email({ message: 'Must be a valid email address' }),

  username: z
    .string()
    .min(3, { message: 'Username must be at least 3 characters' })
    .max(30, { message: 'Username must be at most 30 characters' })
    .regex(/^[a-zA-Z0-9_]+$/, { message: 'Username can only contain letters, numbers, and underscores' }),

  password: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters' })
    .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number' }),

  display_name: z
    .string()
    .min(2, { message: 'Display name must be at least 2 characters' })
    .max(50, { message: 'Display name must be at most 50 characters' }),

  account_type: z.enum(['pet_owner', 'service_provider', 'vendor'], {
    errorMap: () => ({ message: 'account_type must be pet_owner, service_provider, or vendor' }),
  }),

  // Egyptian phone format: +20 followed by 10 digits
  phone: z
    .string()
    .regex(/^\+20[0-9]{10}$/, { message: 'Phone must be a valid Egyptian number (+20XXXXXXXXXX)' })
    .optional(),
});

// ── Inferred TypeScript type ─────────────────────────────────────────────────
export type SignupDto = z.infer<typeof SignupSchema>;
