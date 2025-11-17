import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: false, // Temporarily disabled due to monorepo path resolution issues
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  target: 'es2022',
  external: ['@finai/core', '@finai/chains', '@finai/schemes', 'zod'],
});
