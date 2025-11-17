import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    evm: 'src/evm/index.ts',
  },
  format: ['cjs', 'esm'],
  dts: false, // Temporarily disable DTS generation due to monorepo path resolution issues
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  target: 'es2022',
  external: ['@finai/core', 'viem', '@solana/kit', '@solana/transaction-confirmation', '@solana/wallet-standard-features', '@solana/web3.js', '@solana/spl-token', 'generic-pool', 'zod'],
});
