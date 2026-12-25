import { builtinModules } from 'node:module';
import * as path from 'node:path';
import { defineConfig, loadEnv } from 'vite';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isProd = mode === 'production';
  const outDir = env.OUTPATH || 'dist';

  return {
    build: {
      outDir,
      emptyOutDir: false,
      lib: {
        entry: path.resolve(__dirname, 'src/main.ts'),
        name: 'GinkoSyncPlugin',
        formats: ['cjs']
      },
      minify: isProd,
      sourcemap: !isProd ? 'inline' : false,
      cssCodeSplit: false,
      rollupOptions: {
        external: [
          'obsidian',
          'electron',
          '@codemirror/autocomplete',
          '@codemirror/collab',
          '@codemirror/commands',
          '@codemirror/language',
          '@codemirror/lint',
          '@codemirror/search',
          '@codemirror/state',
          '@codemirror/view',
          '@lezer/common',
          '@lezer/highlight',
          '@lezer/lr',
          // Add these to your external list to prevent them from being bundled
          'path',
          'fs',
          'fs/promises',
          ...builtinModules
        ],
        output: {
          format: 'cjs',
          exports: 'default',
          entryFileNames: 'main.js',
          assetFileNames: (assetInfo) => {
            if (
              assetInfo.name &&
              assetInfo.name.toLowerCase().endsWith('.css')
            ) {
              return 'styles.css';
            }
            return 'assets/[name]-[hash][extname]';
          },
          inlineDynamicImports: true,
          banner:
            '/* Ginko 0.1.11 | MIT | https://github.com/lupinum-dev/ginko-obsidian */'
        }
      },
      target: 'node20'
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@core': path.resolve(__dirname, './src/core'),
        '@fwk-ginko': path.resolve(__dirname, './src/frameworks/ginko')
      }
    },
    // Add this section to tell Vite how to handle Node.js built-ins
    optimizeDeps: {
      exclude: ['fs/promises', 'path', ...builtinModules]
    }
  };
});
