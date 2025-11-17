import { defineWorkspace } from 'vitest/config';

// define workspace
export default defineWorkspace([
  'packages/*/vitest.config.ts',
]);
