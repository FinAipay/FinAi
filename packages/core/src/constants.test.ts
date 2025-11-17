/**
 * Constants Tests
 */

import { describe, it, expect } from 'vitest';
import {
  X402_VERSION,
  SUPPORTED_X402_VERSIONS,
  PAYMENT_SCHEMES,
  type X402Version,
  type PaymentScheme
} from './constants';

describe('Constants', () => {
  describe('X402_VERSION', () => {
    it('should be 1', () => {
      expect(X402_VERSION).toBe(1);
    });
  });

  describe('SUPPORTED_X402_VERSIONS', () => {
    it('should include version 1', () => {
      expect(SUPPORTED_X402_VERSIONS).toContain(1);
    });

    it('should be readonly', () => {
      expect(() => {
        (SUPPORTED_X402_VERSIONS as any).push(2);
      }).toThrow();
    });
  });

  describe('PAYMENT_SCHEMES', () => {
    it('should include exact and exact-permit', () => {
      expect(PAYMENT_SCHEMES).toContain('exact');
      expect(PAYMENT_SCHEMES).toContain('exact-permit');
    });

    it('should be readonly', () => {
      expect(() => {
        (PAYMENT_SCHEMES as any).push('new-scheme');
      }).toThrow();
    });
  });

  describe('Type guards', () => {
    it('should validate X402Version type', () => {
      const validVersion: X402Version = 1;
      expect(validVersion).toBe(1);

      // This would cause a TypeScript error if uncommented:
      // const invalidVersion: X402Version = 2;
    });

    it('should validate PaymentScheme type', () => {
      const validScheme: PaymentScheme = 'exact';
      expect(validScheme).toBe('exact');

      const validPermitScheme: PaymentScheme = 'exact-permit';
      expect(validPermitScheme).toBe('exact-permit');
    });
  });
});
