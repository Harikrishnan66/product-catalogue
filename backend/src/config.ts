import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true');

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  /** Set to 1 when running behind a reverse proxy (nginx, ALB) so client IPs are correct. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  FAKESTORE_BASE_URL: z.url().default('https://fakestoreapi.com'),
  PRODUCT_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(300),
  /** Comma separated product ids chosen as "top rated" for the home page. */
  FEATURED_PRODUCT_IDS: z.string().default(''),

  SALES_INBOX_EMAIL: z.email(),
  MAIL_FROM: z.string().min(3).default('Catalogue <no-reply@example.com>'),
  SMTP_HOST: z.string().min(1).default('localhost'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${problems}\nSee .env.example`);
  }
  const c = parsed.data;
  const list = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  return {
    port: c.PORT,
    trustProxy: c.TRUST_PROXY,
    fakeStoreBaseUrl: c.FAKESTORE_BASE_URL,
    productCacheTtlMs: c.PRODUCT_CACHE_TTL_SECONDS * 1000,
    featuredProductIds: list(c.FEATURED_PRODUCT_IDS),
    salesInbox: c.SALES_INBOX_EMAIL,
    smtp: {
      host: c.SMTP_HOST,
      port: c.SMTP_PORT,
      secure: c.SMTP_SECURE,
      user: c.SMTP_USER || undefined,
      pass: c.SMTP_PASS || undefined,
      from: c.MAIL_FROM,
    },
  };
}
