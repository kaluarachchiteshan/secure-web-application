import 'dotenv/config';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/secureweb'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('1d'),

  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  SCHEDULER_ENABLED: booleanString.default('true'),
  SCHEDULER_INTERVAL_MINUTES: z.coerce.number().int().min(1).default(15),
  SCHEDULER_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),

  /** Allow scanning loopback/private network targets (never enable in production). */
  ALLOW_PRIVATE_TARGETS: booleanString.default('false'),

  /** Optional bootstrap admin, created on start-up if no admin exists. */
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(10).optional(),
  ADMIN_NAME: z.string().default('Administrator'),

  /** Serve the built frontend (frontend/dist) from the API process. */
  SERVE_CLIENT: booleanString.default('false'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // Logger is not available yet; fail fast with a readable message.
  console.error(`Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production' && data.ALLOW_PRIVATE_TARGETS) {
  console.error('ALLOW_PRIVATE_TARGETS must not be enabled in production.');
  process.exit(1);
}

export const env = Object.freeze({
  ...data,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  corsOrigins: data.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
});
