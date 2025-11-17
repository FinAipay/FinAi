import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: false, // Temporarily disable DTS due to monorepo path resolution issues
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  target: 'es2022',
  external: ['@finai/core', '@finai/chains', 'zod', '@solana/web3.js', '@solana/spl-token'],
});
