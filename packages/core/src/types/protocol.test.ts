/**
 * Protocol Types Tests
 */

import { describe, it, expect } from 'vitest';
import {
  PaymentRequiredResponseSchema,
  PaymentRequirementsSchema,
  PaymentPayloadSchema,
  X402_VERSION,
  PAYMENT_SCHEMES,
} from './protocol';

describe('Protocol Types', () => {
  describe('PaymentRequiredResponseSchema', () => {
    it('should validate valid payment required response', () => {
      const validResponse = {
        x402Version: X402_VERSION,
        accepts: [
          {
            scheme: 'exact',
            network: 'ethereum',
            maxAmountRequired: '1000000000000000000',
            resource: 'https://api.example.com/data',
            description: 'Access to premium data',
            mimeType: 'application/json',
            payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            maxTimeoutSeconds: 300,
            asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
          },
        ],
      };

      const result = PaymentRequiredResponseSchema.safeParse(validResponse);
      expect(result.success).toBe(true);
    });

    it('should reject invalid x402 version', () => {
      const invalidResponse = {
        x402Version: 99,
        accepts: [],
      };

      const result = PaymentRequiredResponseSchema.safeParse(invalidResponse);
      expect(result.success).toBe(false);
    });
  });

  describe('PaymentRequirementsSchema', () => {
    it('should validate valid payment requirements', () => {
      const validRequirements = {
        scheme: 'exact' as const,
        network: 'ethereum',
        maxAmountRequired: '1000000000000000000',
        resource: 'https://api.example.com/data',
        description: 'Access to premium data',
        mimeType: 'application/json',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxTimeoutSeconds: 300,
        asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
      };

      const result = PaymentRequirementsSchema.safeParse(validRequirements);
      expect(result.success).toBe(true);
    });

    it('should reject invalid scheme', () => {
      const invalidRequirements = {
        scheme: 'invalid-scheme',
        network: 'ethereum',
        maxAmountRequired: '1000000000000000000',
        resource: 'https://api.example.com/data',
        description: 'Access to premium data',
        mimeType: 'application/json',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxTimeoutSeconds: 300,
        asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
      };

      const result = PaymentRequirementsSchema.safeParse(invalidRequirements);
      expect(result.success).toBe(false);
    });

    it('should reject invalid URL', () => {
      const invalidRequirements = {
        scheme: 'exact' as const,
        network: 'ethereum',
        maxAmountRequired: '1000000000000000000',
        resource: 'not-a-valid-url',
        description: 'Access to premium data',
        mimeType: 'application/json',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxTimeoutSeconds: 300,
        asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
      };

      const result = PaymentRequirementsSchema.safeParse(invalidRequirements);
      expect(result.success).toBe(false);
    });
  });

  describe('PaymentPayloadSchema', () => {
    it('should validate valid payment payload', () => {
      const validPayload = {
        x402Version: X402_VERSION,
        scheme: 'exact' as const,
        network: 'ethereum',
        payload: {
          authorization: {
            from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            value: '1000000000000000000',
            validAfter: '1000000000',
            validBefore: '1000000000',
            nonce: '0x1234567890abcdef',
          },
        },
      };

      const result = PaymentPayloadSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it('should reject unsupported scheme', () => {
      const invalidPayload = {
        x402Version: X402_VERSION,
        scheme: 'unsupported-scheme',
        network: 'ethereum',
        payload: {},
      };

      const result = PaymentPayloadSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });
  });
});
