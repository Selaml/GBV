export interface AppConfig {
  port: number;
  corsOrigins: string[];
  isProduction: boolean;
  db: {
    host: string;
    port: number;
    username: string;
    password: string;
    name: string;
    sync: boolean;
    logging: boolean;
  };
  jwt: { secret: string; expiresIn: string };
  requireStaff2fa: boolean;
  captchaSecret: string;
  uploadDir: string;
  maxUploadMb: number;
  defaultResponseDays: number;
  largeDonationThreshold: number;
  anthropic: { apiKey: string; model: string };
  iceServers: unknown[];
}

function bool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

function parseIce(v: string | undefined): unknown[] {
  if (!v) return [{ urls: 'stun:stun.l.google.com:19302' }];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default (): AppConfig => ({
  port: parseInt(process.env.PORT ?? '4000', 10),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  isProduction: process.env.NODE_ENV === 'production',
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME ?? 'gbv_platform',
    sync: bool(process.env.DB_SYNC, false),
    logging: bool(process.env.DB_LOGGING, false),
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? '',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  },
  requireStaff2fa: bool(process.env.REQUIRE_STAFF_2FA, true),
  captchaSecret: process.env.CAPTCHA_SECRET ?? '',
  uploadDir: process.env.UPLOAD_DIR ?? './storage',
  maxUploadMb: parseInt(process.env.MAX_UPLOAD_MB ?? '15', 10),
  defaultResponseDays: parseInt(process.env.DEFAULT_RESPONSE_DAYS ?? '3', 10),
  largeDonationThreshold: parseFloat(process.env.LARGE_DONATION_THRESHOLD ?? '20000'),
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY ?? '',
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
  },
  iceServers: parseIce(process.env.ICE_SERVERS),
});

/** Fails fast at startup when a required secret is missing. */
export function assertRequiredConfig(): void {
  const missing: string[] = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.startsWith('change-me')) missing.push('JWT_SECRET');
  if (!process.env.FIELD_ENCRYPTION_KEYS || process.env.FIELD_ENCRYPTION_KEYS.includes('REPLACE_WITH')) {
    missing.push('FIELD_ENCRYPTION_KEYS');
  }
  if (!process.env.CAPTCHA_SECRET || process.env.CAPTCHA_SECRET.startsWith('change-me')) missing.push('CAPTCHA_SECRET');
  if (missing.length) {
    throw new Error(
      `Missing or placeholder configuration: ${missing.join(', ')}. Copy .env.example to .env and set real values.`,
    );
  }
}
