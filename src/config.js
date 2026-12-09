require('dotenv').config({ quiet: true });

const REQUIRED = ['DATABASE_URL'];

function fail(msg) {
  console.error(`[config] ${msg}`);
  process.exit(1);
}

for (const key of REQUIRED) {
  if (!process.env[key]) fail(`${key} wajib diisi (lihat .env.example)`);
}

const config = {
  port: Number(process.env.PORT) || 3000,
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
    accessTtl: '15m',
    refreshTtlDays: 7,
  },
  midtrans: {
    serverKey: process.env.MIDTRANS_SERVER_KEY || '',
    clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER || 'local',
    s3: {
      endpoint: process.env.S3_ENDPOINT || '',
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    },
  },
};

if (config.isProd) {
  if (!process.env.JWT_ACCESS_SECRET) fail('JWT_ACCESS_SECRET wajib di production');
  if (!process.env.JWT_REFRESH_SECRET) fail('JWT_REFRESH_SECRET wajib di production');
}

module.exports = config;
