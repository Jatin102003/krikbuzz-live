import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: true },
    },
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-jwt-secret-key-for-vitest-only',
      AI_API_KEY: '',
      AI_MODERATION_REQUIRED: 'false',
      SIMULATOR_AUTO_START: 'false',
      SIMULATOR_LOOP: 'true',
      SIMULATOR_INTERVAL_MS: '500',
    },
  },
});
