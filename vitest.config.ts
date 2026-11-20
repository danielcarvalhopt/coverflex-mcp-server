import { defineConfig } from 'vitest/config';
import { tmpdir } from 'node:os';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    env: {
      COVERFLEX_ENABLE_EXPERIMENTAL: 'true',
      COVERFLEX_WRITE_GROUPS: 'reimbursements,finance,account,benefits',
      COVERFLEX_UPLOAD_DIR: tmpdir(),
    },
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
