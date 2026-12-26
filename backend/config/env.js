import dotenv from 'dotenv';

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

if (isProduction && !process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI environment variable must be set in production.');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: NODE_ENV,
  isProduction,
  isTest: NODE_ENV === 'test',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/krikbuzz_live',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-this-secret-before-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  aiApiKey: (process.env.AI_API_KEY || '').trim(),
  aiModel: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
  aiModerationRequired:
    process.env.AI_MODERATION_REQUIRED === 'true' ||
    (isProduction && Boolean((process.env.AI_API_KEY || '').trim())),
  simulatorIntervalMs: Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS) || 3000),
  simulatorAutoStart: process.env.SIMULATOR_AUTO_START !== 'false',
  simulatorLoop: process.env.SIMULATOR_LOOP !== 'false',
  simulatorTotalOvers: Math.max(1, Number(process.env.SIMULATOR_TOTAL_OVERS) || 20),
  redisUrl: (process.env.REDIS_URL || '').trim(),
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: (process.env.ADMIN_NAME || 'Admin').trim(),
};

export function getAllowedOrigins() {
  return env.frontendUrl
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}
