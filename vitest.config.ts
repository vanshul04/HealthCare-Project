import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 30000,
    include: ['tests/**/*.ts', 'tests/**/*.spec.ts'],
    exclude: ['.opencode/**', 'node_modules/**'],
  },
});
