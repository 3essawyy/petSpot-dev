import { z } from 'zod';

// ── Schema ──────────────────────────────────────────────────────────────────
export const LoginSchema = z.object({
  email: z.string().email({ message: 'Must be a valid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

// ── Inferred TypeScript type ─────────────────────────────────────────────────
export type LoginDto = z.infer<typeof LoginSchema>;
