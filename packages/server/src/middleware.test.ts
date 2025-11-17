/**
 * Payment Middleware Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PaymentMiddleware } from './middleware';
import { PaymentMiddlewareConfig } from './types';
import { X402_VERSION, PAYMENT_SCHEMES } from '@finai/core';

describe('PaymentMiddleware', () => {
  let middleware: PaymentMiddleware;
  let config: PaymentMiddlewareConfig;

  beforeEach(() => {
    config = {
      facilitatorUrl: 'http://localhost:3000',
      supportedNetworks: ['ethereum', 'bsc'],
      paymentTimeout: 300,
      localMode: false,
    };

    middleware = new PaymentMiddleware(config);
  });

  describe('validatePaymentPayload', () => {
    it('should accept valid payment payload', async () => {
      const payload = {
        x402Version: X402_VERSION,
        scheme: 'exact' as const,
        network: 'ethereum',
        payload: {
          authorization: {
            from: '0x123',
            to: '0x456',
            value: '1000000000000000000',
            validAfter: '1000000000',
            validBefore: '1000000000',
            nonce: '0x123',
          }
        }
      };

      const context = {
        paymentRequirements: {
          scheme: 'exact',
          network: 'ethereum',
          maxAmountRequired: '1000000000000000000',
          resource: '/test',
          description: 'Test payment',
          mimeType: 'application/json',
          payTo: '0x456',
          maxTimeoutSeconds: 300,
          asset: '0x0000000000000000000000000000000000000000',
        }
      };

      // This should not throw
      expect(async () => {
        await (middleware as any).validatePaymentPayload(payload, context);
      }).not.toThrow();
    });

    it('should reject invalid x402 version', async () => {
      const payload = {
        x402Version: 99,
        scheme: 'exact' as const,
        network: 'ethereum',
        payload: {}
      };

      const context = { paymentRequirements: {} as any };

      await expect(async () => {
        await (middleware as any).validatePaymentPayload(payload, context);
      }).rejects.toThrow();
    });

    it('should reject unsupported network', async () => {
      const payload = {
        x402Version: X402_VERSION,
        scheme: 'exact' as const,
        network: 'unsupported-network',
        payload: {}
      };

      const context = { paymentRequirements: {} as any };

      await expect(async () => {
        await (middleware as any).validatePaymentPayload(payload, context);
      }).rejects.toThrow();
    });
  });

  describe('generateRequirements', () => {
    it('should generate payment requirements from config', async () => {
      const context = {
        path: '/api/data',
        method: 'GET',
        headers: {},
      };

      const routeConfig = {
        asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
        amount: '1000000',
        recipient: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        description: 'Access to premium data',
        mimeType: 'application/json',
      };

      const requirements = await (middleware as any).generateRequirements(context, routeConfig);

      expect(requirements.scheme).toBe('exact');
      expect(requirements.network).toBe('ethereum'); // Default network
      expect(requirements.maxAmountRequired).toBe('1000000');
      expect(requirements.resource).toBe('/api/data');
      expect(requirements.payTo).toBe(routeConfig.recipient);
      expect(requirements.asset).toBe(routeConfig.asset);
    });
  });

  describe('createPaymentRequiredError', () => {
    it('should create payment required error with correct response', () => {
      const requirements = {
        scheme: 'exact' as const,
        network: 'ethereum',
        maxAmountRequired: '1000000000000000000',
        resource: '/test',
        description: 'Test payment',
        mimeType: 'application/json',
        payTo: '0x456',
        maxTimeoutSeconds: 300,
        asset: '0x0000000000000000000000000000000000000000',
      };

      const error = (middleware as any).createPaymentRequiredError(requirements);

      expect(error.code).toBe('PAYMENT_INSUFFICIENT_FUNDS');
      expect(error.httpStatusCode).toBe(402);
      expect((error as any).responseData).toEqual({
        x402Version: X402_VERSION,
        accepts: [requirements],
      });
    });
  });
});
