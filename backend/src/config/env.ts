import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  ACCESS_TOKEN_SECRET: z.string().min(32, 'ACCESS_TOKEN_SECRET must be at least 32 characters'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  SUBSCRIPTION_DEMO_PAYMENTS: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
  // Comma-separated immutable User IDs allowed to view cross-organization SaaS billing data. Empty means disabled.
  PLATFORM_ADMIN_USER_IDS: z.string().default(''),
  CLICK_SERVICE_ID: z.string().trim().optional(),
  CLICK_MERCHANT_ID: z.string().trim().optional(),
  CLICK_SECRET_KEY: z.string().trim().optional(),
  CLICK_CHECKOUT_URL: z.string().url().default('https://my.click.uz/services/pay'),
  PAYME_MERCHANT_ID: z.string().trim().optional(),
  PAYME_MERCHANT_KEY: z.string().trim().optional(),
  PAYME_MERCHANT_LOGIN: z.string().trim().default('Paycom'),
  PAYME_CHECKOUT_URL: z.string().url().default('https://checkout.paycom.uz'),
  INTEGRATION_ENCRYPTION_KEY: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().url().default('http://localhost:4000/api/integrations/google/callback'),
  OPENAI_API_KEY: z.string().trim().optional().transform((value) => value || undefined),
  OPENAI_MODEL: z.enum(['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol']).default('gpt-6-luna'),
  OPENAI_MONTHLY_BUDGET_USD: z.coerce.number().min(0.1).max(1000).default(5),
  OPENAI_GLOBAL_MONTHLY_BUDGET_USD: z.coerce.number().min(0.1).max(10000).default(25),
});

const parsed = envSchema.safeParse(process.env);

if (parsed.success && parsed.data.INTEGRATION_ENCRYPTION_KEY && !/^[a-fA-F0-9]{64}$/.test(parsed.data.INTEGRATION_ENCRYPTION_KEY)) {
  console.error('INTEGRATION_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 bytes).');
  process.exit(1);
}

if (parsed.success && parsed.data.NODE_ENV === 'production' && !parsed.data.INTEGRATION_ENCRYPTION_KEY) {
  console.error('INTEGRATION_ENCRYPTION_KEY is required in production.');
  process.exit(1);
}

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.success && parsed.data.NODE_ENV === 'production' && !parsed.data.COOKIE_SECURE) {
  console.error('COOKIE_SECURE must be true in production.');
  process.exit(1);
}

if (parsed.success && parsed.data.COOKIE_SAME_SITE === 'none' && !parsed.data.COOKIE_SECURE) {
  console.error('COOKIE_SECURE must be true when COOKIE_SAME_SITE=none.');
  process.exit(1);
}

if (parsed.success && parsed.data.NODE_ENV === 'production' && parsed.data.SUBSCRIPTION_DEMO_PAYMENTS) {
  console.error('SUBSCRIPTION_DEMO_PAYMENTS must be false in production.');
  process.exit(1);
}

export const env = {
  ...parsed.data,
  COOKIE_SECURE: parsed.data.COOKIE_SECURE === 'true',
  allowedOrigins: parsed.data.WEB_ORIGIN.split(',').map((origin) => origin.trim()),
  platformAdminUserIds: parsed.data.PLATFORM_ADMIN_USER_IDS.split(',').map((userId) => userId.trim()).filter(Boolean),
};
