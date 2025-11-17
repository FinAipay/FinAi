/**
 * Security Middleware and Validation
 *
 * Comprehensive security layer with input validation, sanitization,
 * rate limiting, and attack prevention for FinAI server.
 */

import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { createFinAIError, ERROR_CODES, FinAIError } from '@finai/core';

// ============================================================================
// Input Validation Schemas
// ============================================================================

/**
 * Request sanitization schema
 */
export const RequestSanitizationSchema = z.object({
  body: z.record(z.any()).optional(),
  query: z.record(z.any()).optional(),
  params: z.record(z.string()).optional(),
  headers: z.record(z.string()).optional(),
});

/**
 * Payment payload validation schema with security checks
 */
export const SecurePaymentPayloadSchema = z.object({
  x402Version: z.number().int().min(1).max(1),
  scheme: z.enum(['exact', 'exact-permit']),
  network: z.string().min(1).max(50).regex(/^[a-zA-Z0-9_-]+$/),
  payload: z.object({
    authorization: z.object({
      from: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
      to: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
      value: z.string().regex(/^[0-9]+$/).refine((val) => {
        try {
          BigInt(val);
          return val.length <= 78; // Reasonable limit for ETH amounts
        } catch {
          return false;
        }
      }),
      validAfter: z.union([z.string(), z.number()]).refine((val) => {
        const num = typeof val === 'string' ? parseInt(val) : val;
        return num >= 0; // validAfter can be any timestamp >= 0
      }, "validAfter must be a valid timestamp"),
      validBefore: z.union([z.string(), z.number()]).refine((val) => {
        const num = typeof val === 'string' ? parseInt(val) : val;
        return num > Date.now() / 1000; // validBefore must be in the future
      }, "validBefore must be in the future"),
      nonce: z.string().regex(/^0x[a-fA-F0-9]{1,64}$/),
      v: z.number().int().min(0).max(255).optional(),
      r: z.string().regex(/^0x[a-fA-F0-9]{64}$/).optional(),
      s: z.string().regex(/^0x[a-fA-F0-9]{64}$/).optional(),
    }).optional(),
  }).strict(),
}).strict();

/**
 * IP address validation
 */
export const IPAddressSchema = z.string().refine((ip) => {
  // Basic IP validation
  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;

  if (ipv4Regex.test(ip)) {
    return ip.split('.').every(part => {
      const num = parseInt(part);
      return num >= 0 && num <= 255;
    });
  }

  return ipv6Regex.test(ip);
}, 'Invalid IP address format');

/**
 * User agent validation (basic)
 */
export const UserAgentSchema = z.string().min(1).max(500).refine((ua) => {
  // Reject obviously malicious patterns
  const maliciousPatterns = [
    /\b(script|javascript|vbscript|onload|onerror)\b/i,
    /<.*>/,
    /\b(eval|exec|system)\b/i,
    /\b(union|select|insert|delete|update|drop)\b/i, // SQL injection attempts
  ];

  return !maliciousPatterns.some(pattern => pattern.test(ua));
}, 'Suspicious user agent detected');

// ============================================================================
// Security Middleware
// ============================================================================

export interface SecurityConfig {
  /** Enable input sanitization */
  enableSanitization: boolean;

  /** Enable rate limiting */
  enableRateLimit: boolean;

  /** Rate limit window (ms) */
  rateLimitWindow: number;

  /** Max requests per window */
  maxRequestsPerWindow: number;

  /** Enable CORS protection */
  enableCorsProtection: boolean;

  /** Allowed origins */
  allowedOrigins: string[];

  /** Enable request size limits */
  enableRequestSizeLimit: boolean;

  /** Max request body size */
  maxRequestSize: string;

  /** Enable security headers */
  enableSecurityHeaders: boolean;

  /** Trusted proxies */
  trustedProxies: string[];

  /** Block suspicious requests */
  enableSuspiciousRequestBlocking: boolean;
}

/**
 * Security middleware class
 */
export class SecurityMiddleware {
  private config: SecurityConfig;
  private requestCounts = new Map<string, { count: number; resetTime: number }>();

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = {
      enableSanitization: true,
      enableRateLimit: true,
      rateLimitWindow: 15 * 60 * 1000, // 15 minutes
      maxRequestsPerWindow: 100,
      enableCorsProtection: true,
      allowedOrigins: ['http://localhost:3000', 'http://localhost:3001'],
      enableRequestSizeLimit: true,
      maxRequestSize: '10mb',
      enableSecurityHeaders: true,
      trustedProxies: [],
      enableSuspiciousRequestBlocking: true,
      ...config,
    };

    // Clean up rate limit data periodically
    setInterval(() => this.cleanupRateLimitData(), 60000); // Every minute
  }

  /**
   * Create Express middleware for request sanitization
   */
  createSanitizationMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      try {
        if (this.config.enableSanitization) {
          this.sanitizeRequest(req);
        }
        next();
      } catch (error) {
        next(this.createSecurityError('Request sanitization failed', error));
      }
    };
  }

  /**
   * Create Express middleware for rate limiting
   */
  createRateLimitMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableRateLimit) {
        return next();
      }

      const clientId = this.getClientIdentifier(req);

      if (this.isRateLimited(clientId)) {
        return res.status(429).json({
          success: false,
          error: 'Too many requests',
          retryAfter: this.getRetryAfter(clientId),
        });
      }

      this.recordRequest(clientId);
      next();
    };
  }

  /**
   * Create Express middleware for CORS protection
   */
  createCorsMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableCorsProtection) {
        return next();
      }

      const origin = req.headers.origin;

      if (origin && this.config.allowedOrigins.includes(origin)) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Access-Control-Allow-Credentials', 'true');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Payment, X-Payment-Response');

        if (req.method === 'OPTIONS') {
          return res.sendStatus(200);
        }
      } else if (origin) {
        // Log rejected CORS attempts
        console.warn(`CORS request rejected for origin: ${origin}, method: ${req.method}, path: ${req.path}`);

        // For OPTIONS requests, return 403 instead of letting browser handle it
        if (req.method === 'OPTIONS') {
          return res.status(403).json({
            success: false,
            error: 'CORS policy violation',
          });
        }
      }

      next();
    };
  }

  /**
   * Create Express middleware for security headers
   */
  createSecurityHeadersMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableSecurityHeaders) {
        return next();
      }

      // Security headers
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Content-Security-Policy', "default-src 'self'");
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

      // Remove server header
      res.removeHeader('X-Powered-By');

      next();
    };
  }

  /**
   * Create Express middleware for suspicious request blocking
   */
  createSuspiciousRequestMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!this.config.enableSuspiciousRequestBlocking) {
        return next();
      }

      // Check for suspicious patterns
      if (this.isSuspiciousRequest(req)) {
        return res.status(403).json({
          success: false,
          error: 'Request blocked for security reasons',
        });
      }

      next();
    };
  }

  /**
   * Validate payment payload with security checks
   */
  async validatePaymentPayload(payload: any): Promise<any> {
    try {
      return SecurePaymentPayloadSchema.parse(payload);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw this.createSecurityError('Invalid payment payload', error);
      }
      throw error;
    }
  }

  /**
   * Sanitize request data
   */
  private sanitizeRequest(req: Request): void {
    // Sanitize headers
    if (req.headers) {
      Object.keys(req.headers).forEach(key => {
        const value = req.headers[key];
        if (typeof value === 'string') {
          // Remove null bytes and other dangerous characters
          req.headers[key] = value.replace(/[\x00-\x1F\x7F]/g, '');
        }
      });
    }

    // Sanitize query parameters
    if (req.query) {
      Object.keys(req.query).forEach(key => {
        const value = req.query[key];
        if (typeof value === 'string') {
          req.query[key] = this.sanitizeString(value);
        }
      });
    }

    // Sanitize body (basic)
    if (req.body && typeof req.body === 'object') {
      this.sanitizeObject(req.body);
    }
  }

  /**
   * Sanitize string value
   */
  private sanitizeString(value: string): string {
    return value
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .trim()
      .substring(0, 10000); // Limit length
  }

  /**
   * Sanitize object recursively
   */
  private sanitizeObject(obj: any): void {
    for (const key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = this.sanitizeString(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        this.sanitizeObject(obj[key]);
      }
    }
  }

  /**
   * Get client identifier for rate limiting
   */
  private getClientIdentifier(req: Request): string {
    // Use IP address as primary identifier
    const ip = this.getClientIP(req);
    return `ip:${ip}`;
  }

  /**
   * Get client IP address
   */
  private getClientIP(req: Request): string {
    // Check trusted proxies
    const xForwardedFor = req.headers['x-forwarded-for'];
    if (xForwardedFor && typeof xForwardedFor === 'string') {
      const ips = xForwardedFor.split(',').map(ip => ip.trim());
      // Return first non-trusted proxy IP
      for (const ip of ips) {
        if (!this.config.trustedProxies.includes(ip)) {
          return ip;
        }
      }
    }

    return req.ip || req.connection.remoteAddress || 'unknown';
  }

  /**
   * Check if client is rate limited
   */
  private isRateLimited(clientId: string): boolean {
    const now = Date.now();
    const clientData = this.requestCounts.get(clientId);

    if (!clientData) {
      return false;
    }

    // Reset counter if window has passed
    if (now > clientData.resetTime) {
      this.requestCounts.delete(clientId);
      return false;
    }

    return clientData.count >= this.config.maxRequestsPerWindow;
  }

  /**
   * Record request for rate limiting
   */
  private recordRequest(clientId: string): void {
    const now = Date.now();
    const resetTime = now + this.config.rateLimitWindow;

    const clientData = this.requestCounts.get(clientId);
    if (clientData && now <= clientData.resetTime) {
      clientData.count++;
    } else {
      this.requestCounts.set(clientId, { count: 1, resetTime });
    }
  }

  /**
   * Get retry after time for rate limited client
   */
  private getRetryAfter(clientId: string): number {
    const clientData = this.requestCounts.get(clientId);
    if (!clientData) return 0;

    const remaining = Math.ceil((clientData.resetTime - Date.now()) / 1000);
    return Math.max(0, remaining);
  }

  /**
   * Clean up old rate limit data
   */
  private cleanupRateLimitData(): void {
    const now = Date.now();
    for (const [clientId, data] of this.requestCounts.entries()) {
      if (now > data.resetTime) {
        this.requestCounts.delete(clientId);
      }
    }
  }

  /**
   * Check if request is suspicious
   */
  private isSuspiciousRequest(req: Request): boolean {
    // Check user agent
    const userAgent = req.headers['user-agent'];
    if (userAgent && !UserAgentSchema.safeParse(userAgent).success) {
      return true;
    }

    // Check for common attack patterns
    const suspiciousPatterns = [
      /\b(sqlmap|nikto|dirbuster|hydra|nessus)\b/i,
      /\b(union|select|insert|delete|update|drop|exec|eval)\b.*\b(select|from|where)\b/i,
      /\.\./, // Directory traversal
      /<script/i, // XSS attempts
    ];

    const requestString = `${req.url} ${JSON.stringify(req.query)} ${JSON.stringify(req.body)}`;

    return suspiciousPatterns.some(pattern => pattern.test(requestString));
  }

  /**
   * Create security error
   */
  private createSecurityError(message: string, originalError?: any): FinAIError {
    return createFinAIError(
      new Error(message),
      ERROR_CODES.PROTOCOL_INVALID_PAYLOAD,
      {
        security: true,
        originalError: originalError?.message
      }
    );
  }
}

/**
 * Create security middleware instance
 */
export function createSecurityMiddleware(config?: Partial<SecurityConfig>): SecurityMiddleware {
  return new SecurityMiddleware(config);
}

/**
 * Utility function to validate and sanitize payment payload
 */
export async function validateSecurePaymentPayload(payload: any): Promise<any> {
  const security = new SecurityMiddleware();
  return security.validatePaymentPayload(payload);
}
