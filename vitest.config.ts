// START-FILE: vitest.config.ts
import * as path from 'node:path';
// vue plugin removed as per original code
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    // vue(), // Not used here
  ],
  test: {
    globals: true,
    environment: 'node',
    exclude: ['ARHUVE/**', '**/node_modules/**', '**/dist/**', '**/build/**'],
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@fwk-ginko': path.resolve(__dirname, './src/frameworks/ginko'), // Keep alias definition
      '@core': path.resolve(__dirname, './src/core')
    }
  }
});
// END-FILE: vitest.config.ts
