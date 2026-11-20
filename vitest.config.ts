import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    env: {
      COVERFLEX_ENABLE_EXPERIMENTAL: 'true',
      COVERFLEX_WRITE_GROUPS: 'reimbursements,finance,account,benefits',
    },
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
