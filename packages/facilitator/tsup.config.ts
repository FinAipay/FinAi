import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/server.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  target: 'es2022',
  external: ['@finai/core', '@finai/chains', '@finai/schemes', 'express', 'cors', 'helmet', 'zod'],
});
