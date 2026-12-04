import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// CI runs in UTC; pin local runs to UTC too so date-derived outputs (goldens, scan stamps) match.
process.env.TZ = 'UTC';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    maxWorkers: 2,
    pool: 'threads',
    exclude: ['tests/tailor/known-issues.spec.ts', 'e2e/**', '**/node_modules/**', '**/dist/**', '**/.worktree*/**'],
  },
});
