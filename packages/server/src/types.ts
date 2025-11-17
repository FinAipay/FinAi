/**
 * FinAI Server Types
 *
 * Types for server middleware and payment handling.
 */

import { z } from 'zod';
import {
  PaymentRequirements,
  PaymentPayload,
  ApiResponse
} from '@finai/core';

// ============================================================================
// Middleware Configuration
// ============================================================================

/**
 * Payment middleware configuration
 */
export const PaymentMiddlewareConfigSchema = z.object({
  /** Facilitator URL for remote verification/settlement */
  facilitatorUrl: z.string().url().optional(),

  /** Local verification mode (skip facilitator) */
  localMode: z.boolean().default(false),

  /** Supported networks */
  supportedNetworks: z.array(z.string()).default([]),

  /** Payment timeout in seconds */
  paymentTimeout: z.number().int().positive().default(300),

  /** Cache configuration */
  cache: z.object({
    enabled: z.boolean().default(true),
    ttl: z.number().int().positive().default(300), // 5 minutes
    maxSize: z.number().int().positive().default(1000),
  }).optional(),

  /** Rate limiting */
  rateLimit: z.object({
    enabled: z.boolean().default(true),
    windowMs: z.number().int().positive().default(900000), // 15 minutes
    maxRequests: z.number().int().positive().default(100),
  }).optional(),

  /** Error handling */
  errorHandling: z.object({
    includeStackTrace: z.boolean().default(false),
    logErrors: z.boolean().default(true),
  }).optional(),
});

export type PaymentMiddlewareConfig = z.infer<typeof PaymentMiddlewareConfigSchema>;

// ============================================================================
// Route Configuration
// ============================================================================

/**
 * Route payment configuration
 */
export const RoutePaymentConfigSchema = z.object({
  /** Payment schemes supported (e.g., ['exact', 'exact-permit']) */
  schemes: z.array(z.string()).optional(),

  /** Networks accepted for this route */
  networks: z.array(z.string()).optional(),

  /** Token address (0x0 for native) */
  asset: z.string(),

  /** Payment amount (in atomic units) */
  amount: z.string().or(z.number()).transform((val) =>
    typeof val === 'number' ? val.toString() : val
  ),

  /** Recipient address */
  recipient: z.string(),

  /** Payment description */
  description: z.string(),

  /** Full resource URL (optional, will be auto-generated if not provided) */
  resource: z.string().url().optional(),

  /** MIME type of response */
  mimeType: z.string().default('application/json'),

  /** Maximum timeout in seconds for payment completion */
  maxTimeoutSeconds: z.number().int().positive().optional(),

  /** Output schema (optional) */
  outputSchema: z.record(z.any()).optional(),

  /** Custom payment requirements (extra field in x402) */
  customRequirements: z.record(z.any()).optional(),

  /** Dynamic pricing function */
  dynamicPricing: z.function().optional(),
});

export type RoutePaymentConfig = z.infer<typeof RoutePaymentConfigSchema>;

// ============================================================================
// Payment Context
// ============================================================================

/**
 * Payment context for middleware
 */
export const PaymentContextSchema = z.object({
  /** Request ID */
  requestId: z.string(),

  /** Client IP */
  clientIp: z.string(),

  /** User agent */
  userAgent: z.string().optional(),

  /** Request timestamp */
  timestamp: z.date(),

  /** HTTP method */
  method: z.string(),

  /** Request path */
  path: z.string(),

  /** Request headers */
  headers: z.record(z.string()),

  /** Payment payload (if provided) */
  paymentPayload: z.any().optional(),

  /** Payment requirements */
  paymentRequirements: z.array(z.any()).optional(),

  /** Verification result */
  verificationResult: z.any().optional(),

  /** Settlement result */
  settlementResult: z.any().optional(),

  /** Custom metadata */
  metadata: z.record(z.any()).optional(),
});

export type PaymentContext = z.infer<typeof PaymentContextSchema>;

// ============================================================================
// Cache Types
// ============================================================================

/**
 * Cache entry
 */
export const CacheEntrySchema = z.object({
  key: z.string(),
  value: z.any(),
  expiresAt: z.date(),
  createdAt: z.date(),
});

export type CacheEntry = z.infer<typeof CacheEntrySchema>;

/**
 * Payment cache interface
 */
export interface PaymentCache {
  /**
   * Get cached value
   */
  get(key: string): Promise<any | undefined>;

  /**
   * Set cached value
   */
  set(key: string, value: any, ttl?: number): Promise<void>;

  /**
   * Delete cached value
   */
  delete(key: string): Promise<boolean>;

  /**
   * Clear all cache
   */
  clear(): Promise<void>;

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  };

  /**
   * Cache payment verification result
   */
  cachePaymentResult(payload: any, requirements: any, result: any, isSuccessful: boolean): Promise<void>;

  /**
   * Get cached payment result
   */
  getPaymentResult(payload: any, requirements: any): Promise<any | undefined>;
}

// ============================================================================
// Facilitator Client Types
// ============================================================================

/**
 * Facilitator client interface
 */
export interface FacilitatorClient {
  /**
   * Verify payment
   */
  verifyPayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<ApiResponse<any>>;

  /**
   * Settle payment
   */
  settlePayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<ApiResponse<any>>;

  /**
   * Get supported schemes and networks
   */
  getSupportedKinds(): Promise<ApiResponse<any>>;

  /**
   * Health check
   */
  healthCheck(): Promise<boolean>;
}

// ============================================================================
// Payment Handler Types
// ============================================================================

/**
 * Payment handler function type
 */
export type PaymentHandler = (
  context: PaymentContext,
  next: () => Promise<any>
) => Promise<any>;

/**
 * Payment requirement generator
 */
export type PaymentRequirementGenerator = (
  context: PaymentContext,
  config: RoutePaymentConfig
) => Promise<PaymentRequirements>;

// ============================================================================
// Rate Limiting Types
// ============================================================================

/**
 * Rate limit store interface
 */
export interface RateLimitStore {
  /**
   * Increment request count for key
   */
  increment(key: string): Promise<{
    count: number;
    resetTime: Date;
  }>;

  /**
   * Reset counter for key
   */
  reset(key: string): Promise<void>;

  /**
   * Check if key is rate limited
   */
  isLimited(key: string, maxRequests: number, windowMs: number): Promise<boolean>;
}

// ============================================================================
// Error Response Types
// ============================================================================

/**
 * Payment required response (HTTP 402)
 */
export const PaymentRequiredResponseSchema = z.object({
  x402Version: z.number(),
  accepts: z.array(z.any()), // PaymentRequirements[]
  error: z.string().optional(),
});

export type PaymentRequiredResponse = z.infer<typeof PaymentRequiredResponseSchema>;

/**
 * Payment error response
 */
export const PaymentErrorResponseSchema = z.object({
  error: z.string(),
  code: z.string(),
  details: z.any().optional(),
  timestamp: z.string(),
});

export type PaymentErrorResponse = z.infer<typeof PaymentErrorResponseSchema>;

// ============================================================================
// Export all schemas
// ============================================================================

export const ServerSchemas = {
  PaymentMiddlewareConfig: PaymentMiddlewareConfigSchema,
  RoutePaymentConfig: RoutePaymentConfigSchema,
  PaymentContext: PaymentContextSchema,
  CacheEntry: CacheEntrySchema,
  PaymentRequiredResponse: PaymentRequiredResponseSchema,
  PaymentErrorResponse: PaymentErrorResponseSchema,
} as const;
