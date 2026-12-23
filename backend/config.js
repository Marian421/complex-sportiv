// Every setting the app reads from the environment, in one place.
// The same image runs on the laptop, in CI and on the cluster: only these change.
require("dotenv").config({ quiet: true });

const env = process.env;
const isTest = env.NODE_ENV === "test";

const required = (name) => {
  if (!env[name]) throw new Error(`Missing environment variable ${name}`);
  return env[name];
};

module.exports = {
  isTest,
  serviceName: env.OTEL_SERVICE_NAME || "api",
  logLevel: env.LOG_LEVEL || "info",
  metricsPort: Number(env.METRICS_PORT || 9100),
  port: Number(env.PORT || 5000),
  databaseUrl: env.DATABASE_URL, // when unset, pg falls back to PGHOST, PGUSER...
  // "PRODUCTION" is what the live server sets today
  // Per process. Copies x this must stay under Postgres' max_connections (100)
  databasePoolSize: Number(env.DATABASE_POOL_SIZE || 10),
  drainSeconds: Number(env.DRAIN_SECONDS || 3),
  databaseSsl: env.DATABASE_SSL === "true" || env.NODE_ENV === "PRODUCTION",
  redisUrl: env.REDIS_URL || "redis://localhost:6380",
  // Only needed when several test runs share one Redis: channels, unlike keys,
  // are not separated by database number
  redisPrefix: env.REDIS_PREFIX || "main",
  // Load tests come from one address, so they need more room than a person
  rateLimitFactor: Number(env.RATE_LIMIT_FACTOR || 1),
  // How many proxies sit in front of us and add to X-Forwarded-For
  trustProxyHops: Number(env.TRUST_PROXY_HOPS || 1),
  clientUrl: env.CLIENT_URL || "https://complex-sportiv.vercel.app",
  corsOrigins: (
    env.CORS_ORIGINS ||
    "http://localhost:5173,https://complex-sportiv.vercel.app"
  ).split(","),
  cookie: {
    httpOnly: true,
    secure: env.COOKIE_SECURE !== "false",
    sameSite: env.COOKIE_SAMESITE || "None",
  },
  email: {
    provider: isTest ? "memory" : env.EMAIL_PROVIDER || "sendgrid",
    from:
      !isTest && (env.EMAIL_PROVIDER || "sendgrid") === "sendgrid"
        ? required("EMAIL_FROM") // SendGrid only accepts a verified sender
        : env.EMAIL_FROM || "no-reply@complex-sportiv.local",
    smtpUrl: env.SMTP_URL || "smtp://localhost:1025",
    sendgridKey: env.SENDGRID_API_KEY,
  },
  holdSeconds: Number(env.HOLD_SECONDS || 600),
  payments: {
    url: env.PAYMENT_PROVIDER_URL || "http://localhost:4000",
    apiKey: isTest ? "test-key" : required("PAYMENT_API_KEY"),
    webhookSecret: isTest ? "test-secret" : required("PAYMENT_WEBHOOK_SECRET"),
  },
  images: {
    storage: isTest ? "local" : env.IMAGE_STORAGE || "cloudinary",
    dir: env.UPLOADS_DIR || `${__dirname}/uploads`,
    publicBase: env.UPLOADS_PUBLIC_BASE || "/api/uploads",
  },
};
