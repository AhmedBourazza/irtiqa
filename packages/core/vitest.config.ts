import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/**/types.ts'],
      reporter: ['text', 'json-summary'],
      // DoD-3 : couverture packages/core ≥ 90 % (lignes et branches)
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
