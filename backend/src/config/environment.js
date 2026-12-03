import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const WEAK_SECRET_PATTERNS = [
  'replace_with',
  'changeme',
  'your_secret',
  'jwt_secret',
  'supersecret',
  'password',
  '123456',
];

const nodeEnv = process.env.NODE_ENV || 'development';
const mongodbUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/peoplehub';
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error(
    'JWT_SECRET environment variable must be set and at least 32 characters long.'
  );
}

const lowerSecret = jwtSecret.toLowerCase();
if (WEAK_SECRET_PATTERNS.some((pattern) => lowerSecret.includes(pattern))) {
  throw new Error(
    'JWT_SECRET appears to be a weak or placeholder value. Set a high-entropy random secret.'
  );
}

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawClientUrls
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (allowedOrigins.includes('*')) {
  throw new Error('Wildcard (*) CLIENT_URL is not allowed when credentials are enabled.');
}

const env = Object.freeze({
  port: parsePositiveInt(process.env.PORT, 5000),
  nodeEnv,
  isProduction: nodeEnv === 'production',
  mongodbUri,
  clientUrl: allowedOrigins[0] || 'http://localhost:5173',
  allowedOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  jwtIssuer: 'peoplehub-api',
  jwtAudience: 'peoplehub-client',
  cookieName: 'peoplehub_token',
  orgTimezone: process.env.ORG_TIMEZONE || 'Asia/Kolkata',
  workStartHour: Number.parseInt(process.env.WORK_START_HOUR ?? '9', 10),
  workStartMinute: Number.parseInt(process.env.WORK_START_MINUTE ?? '30', 10),
  seedAdmin: {
    email: process.env.SEED_ADMIN_EMAIL || '',
    password: process.env.SEED_ADMIN_PASSWORD || '',
    firstName: process.env.SEED_ADMIN_FIRST_NAME || 'System',
    lastName: process.env.SEED_ADMIN_LAST_NAME || 'Administrator',
  },
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parsePositiveInt(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    from:
      (process.env.MAIL_FROM || '').trim() ||
      (process.env.SMTP_USER || '').trim() ||
      'PeopleHub HRMS <no-reply@peoplehub.local>',
  },
  sso: {
    redirectBaseUrl: (process.env.SSO_REDIRECT_BASE_URL || `http://localhost:${parsePositiveInt(process.env.PORT, 5000)}/api/v1/auth/sso`).trim(),
    googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
    googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    microsoftClientId: (process.env.MICROSOFT_CLIENT_ID || '').trim(),
    microsoftClientSecret: (process.env.MICROSOFT_CLIENT_SECRET || '').trim(),
    microsoftTenantId: (process.env.MICROSOFT_TENANT_ID || 'common').trim(),
    samlEntryPoint: (process.env.SAML_ENTRY_POINT || '').trim(),
    samlIssuer: (process.env.SAML_ISSUER || 'peoplehub-hrms-sp').trim(),
    samlCertPem: (process.env.SAML_CERT_PEM || '').replace(/\\n/g, '\n').trim(),
  },
  storage: {
    provider:
      (process.env.STORAGE_PROVIDER || '').trim() ||
      ((process.env.S3_BUCKET || '').trim() && (process.env.S3_ACCESS_KEY_ID || '').trim()
        ? 's3'
        : 'mongodb'),
    s3Bucket: (process.env.S3_BUCKET || '').trim(),
    s3Region: (process.env.S3_REGION || 'us-east-1').trim(),
    s3Endpoint: (process.env.S3_ENDPOINT || '').trim(),
    s3AccessKeyId: (process.env.S3_ACCESS_KEY_ID || '').trim(),
    s3SecretAccessKey: (process.env.S3_SECRET_ACCESS_KEY || '').trim(),
    s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  },
  redis: {
    url: (process.env.REDIS_URL || '').trim(),
    keyPrefix: (process.env.REDIS_KEY_PREFIX || 'peoplehub:').trim(),
  },
  paymentWebhookSecret: (process.env.PAYMENT_WEBHOOK_SECRET || '').trim(),
});

export default env;
