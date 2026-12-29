import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/globalSetup.js'],
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-that-is-definitely-longer-than-32-chars',
      SCHEDULER_ENABLED: 'false',
      ALLOW_PRIVATE_TARGETS: 'false',
      LOG_LEVEL: 'silent',
    },
    coverage: { include: ['src/**'], exclude: ['src/server.js', 'src/seed/**', 'src/docs/**'] },
  },
});
