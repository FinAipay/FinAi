/**
 * Security Middleware Tests
 *
 * Tests for security middleware, input validation, and attack prevention.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SecurityMiddleware } from './security';

describe('SecurityMiddleware', () => {
  let security: SecurityMiddleware;

  beforeEach(() => {
    security = new SecurityMiddleware({
      enableSanitization: true,
      enableRateLimit: true,
      rateLimitWindow: 60000, // 1 minute for testing
      maxRequestsPerWindow: 10,
      enableCorsProtection: true,
      allowedOrigins: ['http://localhost:3000'],
      enableRequestSizeLimit: true,
      maxRequestSize: '1mb',
      enableSecurityHeaders: true,
      enableSuspiciousRequestBlocking: true,
    });
  });

  describe('Input Sanitization', () => {
    it('should sanitize request body', () => {
      const mockReq = {
        body: {
          name: '<script>alert("xss")</script>',
          email: 'test@example.com',
          message: 'Hello\x00World', // Null byte
        },
        query: {},
        params: {},
        headers: {},
      };

      security['sanitizeRequest'](mockReq as any);

      expect(mockReq.body.name).not.toContain('<script>');
      expect(mockReq.body.message).not.toContain('\x00');
    });

    it('should sanitize headers', () => {
      const mockReq = {
        body: {},
        query: {},
        params: {},
        headers: {
          'user-agent': 'Mozilla\x00/5.0',
          'x-custom': 'value\x01\x02',
        },
      };

      security['sanitizeRequest'](mockReq as any);

      expect(mockReq.headers['user-agent']).not.toContain('\x00');
      expect(mockReq.headers['x-custom']).not.toContain('\x01');
    });

    it('should handle nested objects', () => {
      const mockReq = {
        body: {
          user: {
            name: '<b>Bold</b>',
            profile: {
              bio: 'Test\x00Bio',
            },
          },
        },
        query: {},
        params: {},
        headers: {},
      };

      security['sanitizeRequest'](mockReq as any);

      expect(mockReq.body.user.name).not.toContain('<b>');
      expect(mockReq.body.user.profile.bio).not.toContain('\x00');
    });
  });

  describe('Payment Payload Validation', () => {
    it('should validate valid payment payload', async () => {
      const validPayload = {
        x402Version: 1,
        scheme: 'exact',
        network: 'ethereum',
        payload: {
          authorization: {
            from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            value: '1000000000000000000',
            validAfter: Math.floor(Date.now() / 1000),
            validBefore: Math.floor(Date.now() / 1000) + 3600,
            nonce: '0x1234567890abcdef',
          },
        },
      };

      const result = await security.validatePaymentPayload(validPayload);
      // The result should be the parsed payload (same as input for valid payloads)
      expect(result.x402Version).toBe(1);
      expect(result.scheme).toBe('exact');
      expect(result.network).toBe('ethereum');
    });

    it('should reject invalid payment payload', async () => {
      const invalidPayload = {
        x402Version: 99, // Invalid version
        scheme: 'exact',
        network: 'ethereum',
      };

      await expect(security.validatePaymentPayload(invalidPayload)).rejects.toThrow();
    });

    it('should reject malformed addresses', async () => {
      const invalidPayload = {
        x402Version: 1,
        scheme: 'exact',
        network: 'ethereum',
        payload: {
          authorization: {
            from: 'invalid-address',
            to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            value: '1000000000000000000',
            validAfter: Math.floor(Date.now() / 1000),
            validBefore: Math.floor(Date.now() / 1000) + 3600,
            nonce: '0x1234567890abcdef',
          },
        },
      };

      await expect(security.validatePaymentPayload(invalidPayload)).rejects.toThrow();
    });

    it('should reject invalid timestamps', async () => {
      const invalidPayload = {
        x402Version: 1,
        scheme: 'exact',
        network: 'ethereum',
        payload: {
          authorization: {
            from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
            value: '1000000000000000000',
            validAfter: Math.floor(Date.now() / 1000) + 3600, // validAfter in future
            validBefore: Math.floor(Date.now() / 1000) - 60, // validBefore in past (invalid)
            nonce: '0x1234567890abcdef',
          },
        },
      };

      await expect(security.validatePaymentPayload(invalidPayload)).rejects.toThrow();
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests within limit', () => {
      const clientId = 'test-client';

      for (let i = 0; i < 5; i++) {
        expect(security['isRateLimited'](clientId)).toBe(false);
        security['recordRequest'](clientId);
      }
    });

    it('should block requests over limit', () => {
      const clientId = 'test-client';

      // Fill up the limit
      for (let i = 0; i < 10; i++) {
        security['recordRequest'](clientId);
      }

      // Next request should be blocked
      expect(security['isRateLimited'](clientId)).toBe(true);
    });

    it('should reset limit after window', () => {
      const clientId = 'test-client';

      // Fill up the limit
      for (let i = 0; i < 10; i++) {
        security['recordRequest'](clientId);
      }

      // Simulate time passing (by directly manipulating the stored data)
      const clientData = (security as any).requestCounts.get(clientId);
      if (clientData) {
        clientData.resetTime = Date.now() - 1000; // Set to past
      }

      expect(security['isRateLimited'](clientId)).toBe(false);
    });
  });

  describe('Client Identification', () => {
    it('should extract IP from various sources', () => {
      const req1 = {
        ip: '192.168.1.1',
        headers: {},
        connection: {}
      } as any;
      expect(security['getClientIP'](req1)).toBe('192.168.1.1');

      const req2 = {
        headers: { 'x-forwarded-for': '10.0.0.1, 192.168.1.1' },
        connection: {}
      } as any;
      expect(security['getClientIP'](req2)).toBe('10.0.0.1');

      const req3 = {
        headers: {},
        connection: { remoteAddress: '172.16.0.1' }
      } as any;
      expect(security['getClientIP'](req3)).toBe('172.16.0.1');
    });

    it('should respect trusted proxies', () => {
      const securityWithProxies = new SecurityMiddleware({
        trustedProxies: ['10.0.0.1'],
        enableRateLimit: true,
        rateLimitWindow: 60000,
        maxRequestsPerWindow: 10,
      });

      const req = {
        headers: { 'x-forwarded-for': '10.0.0.1, 192.168.1.1' }
      } as any;

      expect(securityWithProxies['getClientIP'](req)).toBe('192.168.1.1');
    });
  });

  describe('Suspicious Request Detection', () => {
    it('should detect XSS attempts', () => {
      const suspiciousReq = {
        url: '/api/test',
        headers: {
          'user-agent': '<script>alert("xss")</script>',
        },
      } as any;

      expect(security['isSuspiciousRequest'](suspiciousReq)).toBe(true);
    });

    it('should detect SQL injection attempts', () => {
      const suspiciousReq = {
        url: '/api/test',
        query: { id: "'; SELECT * FROM users; --" },
        headers: { 'user-agent': 'normal-agent' },
      } as any;

      expect(security['isSuspiciousRequest'](suspiciousReq)).toBe(true);
    });

    it('should detect path traversal attempts', () => {
      const suspiciousReq = {
        url: '/api/../../../etc/passwd',
        headers: { 'user-agent': 'normal-agent' },
      } as any;

      expect(security['isSuspiciousRequest'](suspiciousReq)).toBe(true);
    });

    it('should allow normal requests', () => {
      const normalReq = {
        url: '/api/users/123',
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible)',
        },
        query: { limit: '10', offset: '0' },
      } as any;

      expect(security['isSuspiciousRequest'](normalReq)).toBe(false);
    });
  });

  describe('CORS Protection', () => {
    it('should allow configured origins', () => {
      const allowedReq = {
        headers: { origin: 'http://localhost:3000' },
        method: 'GET',
      } as any;

      const mockRes = {
        header: vi.fn(),
      } as any;

      security['createCorsMiddleware']()(allowedReq, mockRes, vi.fn());

      expect(mockRes.header).toHaveBeenCalledWith(
        'Access-Control-Allow-Origin',
        'http://localhost:3000'
      );
    });

    it('should reject unconfigured origins', () => {
      const rejectedReq = {
        headers: { origin: 'http://malicious-site.com' },
        method: 'GET',
      } as any;

      const mockRes = {
        header: vi.fn(),
      } as any;

      security['createCorsMiddleware']()(rejectedReq, mockRes, vi.fn());

      expect(mockRes.header).not.toHaveBeenCalledWith(
        'Access-Control-Allow-Origin',
        'http://malicious-site.com'
      );
    });
  });

  describe('Security Headers', () => {
    it('should set comprehensive security headers', () => {
      const mockRes = {
        setHeader: vi.fn(),
        removeHeader: vi.fn(),
      } as any;

      const next = vi.fn();

      security['createSecurityHeadersMiddleware']()({} as any, mockRes, next);

      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-XSS-Protection', '1; mode=block');
      expect(mockRes.setHeader).toHaveBeenCalledWith('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      expect(mockRes.removeHeader).toHaveBeenCalledWith('X-Powered-By');
    });
  });
});
