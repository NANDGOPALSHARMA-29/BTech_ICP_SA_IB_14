const { z } = require('zod');

const optionalHttpUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().url().refine(
    (value) => value.startsWith('http://') || value.startsWith('https://'),
    'URL must use http or https',
  ).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*[smhd]$/, 'Use an integer duration followed by s, m, h, or d').default('1h'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  ADMIN_EMAIL: z.preprocess((value) => value === '' ? undefined : value, z.string().email().optional()),
  ADMIN_PASSWORD: z.preprocess((value) => value === '' ? undefined : value, z.string().min(12).optional()),
  ADMIN_NAME: z.string().min(1).default('FocusGuard Admin'),
  AGENT_WIN_SETUP_URL: optionalHttpUrl,
  AGENT_WIN_PORTABLE_URL: optionalHttpUrl,
  AGENT_MAC_URL: optionalHttpUrl,
});

function getEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

module.exports = { getEnv };
