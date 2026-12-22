import { z } from 'zod';

// Validate ALL environment variables at startup.
// App crashes immediately with a clear error if anything is missing or malformed.
const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_URL: z.string().default('http://localhost:3000'),

  // ── PostgreSQL (TypeORM) ────────────────────────────────────────────────────
  DATABASE_HOST: z.string().default('localhost'),
  DATABASE_PORT: z.coerce.number().default(5432),
  DATABASE_USER: z.string().default('petspot'),
  DATABASE_PASSWORD: z.string().default('petspot_dev'),
  DATABASE_NAME: z.string().default('petspot'),

  // ── JWT (Custom auth — bcrypt + jsonwebtoken) ───────────────────────────────
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_EXPIRY: z.string().default('1h'),
  JWT_REFRESH_EXPIRY: z.string().default('30d'),

  // ── AWS ────────────────────────────────────────────────────────────────────
  AWS_REGION: z.string().default('eu-central-1'),
  AWS_ACCESS_KEY_ID: z.string().default(''),
  AWS_SECRET_ACCESS_KEY: z.string().default(''),
  AWS_ENDPOINT: z.string().default(''),
  AWS_FORCE_PATH_STYLE: z
    .string()
    .transform((v) => v === 'true')
    .or(z.boolean())
    .default(false),
  S3_BUCKET_NAME: z.string().default('petspot-media'),
  CLOUDFRONT_DOMAIN: z.string().default(''),
  CLOUDFRONT_KEY_PAIR_ID: z.string().default(''),
  CLOUDFRONT_PRIVATE_KEY: z.string().default(''),

  // ── Firebase Admin SDK ─────────────────────────────────────────────────────
  FIREBASE_PROJECT_ID: z.string().default(''),
  FIREBASE_PRIVATE_KEY: z.string().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().default(''),

  // ── Redis (rate-limiting, caching, BullMQ jobs) ────────────────────────────
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // ── Email (for verification & password reset) ──────────────────────────────
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  EMAIL_FROM: z.string().default('no-reply@petspot.app'),

  // ── Feature flags ──────────────────────────────────────────────────────────
  BREEDING_MODE_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .or(z.boolean())
    .default(false),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('❌ Invalid environment variables:', JSON.stringify(result.error.format(), null, 2));
  process.exit(1);
}

export const env = result.data;
export type Env = z.infer<typeof envSchema>;
