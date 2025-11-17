import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    express: 'src/express/index.ts',
  },
  format: ['cjs', 'esm'],
  dts: {
    resolve: true,
  },
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  target: 'es2022',
  treeshake: false,  // 禁用 tree-shaking 以保留所有导出
  external: [
    '@finai/core',
    '@finai/chains',
    '@finai/schemes',
    'zod',
    'express',
    'hono',
    'cors',
    'helmet',
    'viem',  // For address normalization
    'fs',  // Node.js built-in module
  ],
});
