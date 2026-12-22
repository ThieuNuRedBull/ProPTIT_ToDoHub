import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const realRoot = fs.realpathSync(process.cwd());

export default defineConfig({
  root: realRoot,
  resolve: {
    alias: {
      '@': path.resolve(realRoot, 'src'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: [path.resolve(realRoot, 'tests/setup.ts')],
    testTimeout: 20000,
    restoreMocks: true,
  },
});
