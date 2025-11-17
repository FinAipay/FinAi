/**
 * FinAI Unified Error System
 *
 * This file defines the unified error type system for the FinAI payment protocol.
 * Provides structured error handling with proper categorization and context.
 */

import { z } from 'zod';

// ============================================================================
// Error Codes and Categories
// ============================================================================

/**
 * Error code categories
 */
export const ERROR_CATEGORIES = {
  SYSTEM: 'SYSTEM',           // System-level errors (1000-1999)
  BUSINESS: 'BUSINESS',       // Business logic errors (2000-2999)
  CHAIN: 'CHAIN',            // Blockchain-related errors (3000-3999)
  NETWORK: 'NETWORK',        // Network/RPC errors (4000-4999)
  THIRD_PARTY: 'THIRD_PARTY', // Third-party service errors (5000-5999)
} as const;

export type ErrorCategory = typeof ERROR_CATEGORIES[keyof typeof ERROR_CATEGORIES];

/**
 * Comprehensive error codes
 */
export const ERROR_CODES = {
  // System Errors (1000-1999)
  CONFIG_INVALID: 'CONFIG_INVALID',
  CONFIG_MISSING: 'CONFIG_MISSING',
  INITIALIZATION_FAILED: 'INITIALIZATION_FAILED',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  SERIALIZATION_FAILED: 'SERIALIZATION_FAILED',
  DESERIALIZATION_FAILED: 'DESERIALIZATION_FAILED',
  ENCRYPTION_FAILED: 'ENCRYPTION_FAILED',
  DECRYPTION_FAILED: 'DECRYPTION_FAILED',
  UNEXPECTED_ERROR: 'UNEXPECTED_ERROR',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  TIMEOUT: 'TIMEOUT',

  // Business Logic Errors (2000-2999)
  PAYMENT_INSUFFICIENT_FUNDS: 'PAYMENT_INSUFFICIENT_FUNDS',
  PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
  PAYMENT_ALREADY_PROCESSED: 'PAYMENT_ALREADY_PROCESSED',
  PAYMENT_INVALID_AMOUNT: 'PAYMENT_INVALID_AMOUNT',
  PAYMENT_INVALID_RECIPIENT: 'PAYMENT_INVALID_RECIPIENT',
  PAYMENT_INVALID_ASSET: 'PAYMENT_INVALID_ASSET',
  AUTHORIZATION_DENIED: 'AUTHORIZATION_DENIED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  RESOURCE_UNAVAILABLE: 'RESOURCE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',

  // Chain Errors (3000-3999)
  CHAIN_CONNECTION_FAILED: 'CHAIN_CONNECTION_FAILED',
  CHAIN_TRANSACTION_FAILED: 'CHAIN_TRANSACTION_FAILED',
  CHAIN_TRANSACTION_REVERTED: 'CHAIN_TRANSACTION_REVERTED',
  CHAIN_INSUFFICIENT_BALANCE: 'CHAIN_INSUFFICIENT_BALANCE',
  CHAIN_INVALID_ADDRESS: 'CHAIN_INVALID_ADDRESS',
  CHAIN_INVALID_SIGNATURE: 'CHAIN_INVALID_SIGNATURE',
  CHAIN_NONCE_TOO_LOW: 'CHAIN_NONCE_TOO_LOW',
  CHAIN_GAS_TOO_LOW: 'CHAIN_GAS_TOO_LOW',
  CHAIN_GAS_PRICE_TOO_LOW: 'CHAIN_GAS_PRICE_TOO_LOW',
  CHAIN_BLOCK_NOT_FOUND: 'CHAIN_BLOCK_NOT_FOUND',
  CHAIN_TRANSACTION_NOT_FOUND: 'CHAIN_TRANSACTION_NOT_FOUND',
  CHAIN_UNSUPPORTED_OPERATION: 'CHAIN_UNSUPPORTED_OPERATION',

  // Network/RPC Errors (4000-4999)
  NETWORK_UNAVAILABLE: 'NETWORK_UNAVAILABLE',
  NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
  RPC_REQUEST_FAILED: 'RPC_REQUEST_FAILED',
  RPC_INVALID_RESPONSE: 'RPC_INVALID_RESPONSE',
  RPC_RATE_LIMITED: 'RPC_RATE_LIMITED',
  RPC_METHOD_NOT_FOUND: 'RPC_METHOD_NOT_FOUND',

  // Third-party Service Errors (5000-5999)
  THIRD_PARTY_SERVICE_UNAVAILABLE: 'THIRD_PARTY_SERVICE_UNAVAILABLE',
  THIRD_PARTY_RATE_LIMITED: 'THIRD_PARTY_RATE_LIMITED',
  THIRD_PARTY_INVALID_RESPONSE: 'THIRD_PARTY_INVALID_RESPONSE',
  THIRD_PARTY_AUTHENTICATION_FAILED: 'THIRD_PARTY_AUTHENTICATION_FAILED',

  // Protocol-specific Errors (6000-6999)
  PROTOCOL_VERSION_MISMATCH: 'PROTOCOL_VERSION_MISMATCH',
  PROTOCOL_INVALID_PAYLOAD: 'PROTOCOL_INVALID_PAYLOAD',
  PROTOCOL_INVALID_REQUIREMENTS: 'PROTOCOL_INVALID_REQUIREMENTS',
  PROTOCOL_SCHEME_NOT_SUPPORTED: 'PROTOCOL_SCHEME_NOT_SUPPORTED',
  PROTOCOL_NETWORK_NOT_SUPPORTED: 'PROTOCOL_NETWORK_NOT_SUPPORTED',
  PROTOCOL_INVALID_SIGNATURE: 'PROTOCOL_INVALID_SIGNATURE',
  PROTOCOL_INVALID_AUTHORIZATION: 'PROTOCOL_INVALID_AUTHORIZATION',
} as const;

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];

// ============================================================================
// Error Context and Metadata
// ============================================================================

/**
 * Error context information
 */
export const ErrorContextSchema = z.object({
  // Request context
  requestId: z.string().optional(),
  userId: z.string().optional(),
  sessionId: z.string().optional(),

  // Chain context
  chainId: z.string().optional(),
  networkId: z.string().optional(),
  transactionHash: z.string().optional(),
  blockNumber: z.union([z.string(), z.number()]).optional(),

  // Payment context
  paymentId: z.string().optional(),
  scheme: z.string().optional(),
  asset: z.string().optional(),
  amount: z.union([z.string(), z.number()]).optional(),

  // Additional metadata
  metadata: z.record(z.any()).optional(),

  // Timestamp
  timestamp: z.date().default(() => new Date()),
});

export type ErrorContext = z.infer<typeof ErrorContextSchema>;

// ============================================================================
// Base Error Class
// ============================================================================

/**
 * Base FinAI error class
 *
 * All FinAI errors should extend this class to ensure consistent
 * error handling and logging across the application.
 */
export class FinAIError extends Error {
  public readonly code: ErrorCode;
  public readonly category: ErrorCategory;
  public readonly context: ErrorContext;
  public readonly isOperational: boolean;
  public readonly httpStatusCode?: number | undefined;
  public readonly originalError?: Error | undefined;

  constructor(
    code: ErrorCode,
    message: string,
    context: Partial<ErrorContext> = {},
    isOperational = true,
    httpStatusCode?: number,
    originalError?: Error
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.category = this.getCategoryFromCode(code);
    this.context = {
      timestamp: new Date(),
      ...context,
    };
    this.isOperational = isOperational;
    this.httpStatusCode = httpStatusCode as number | undefined;
    this.originalError = originalError as Error | undefined;

    // Capture stack trace
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Get error category from error code
   */
  private getCategoryFromCode(code: ErrorCode): ErrorCategory {
    const codeNumber = parseInt(code.split('_')[1] || '0');

    if (codeNumber >= 1000 && codeNumber < 2000) return ERROR_CATEGORIES.SYSTEM;
    if (codeNumber >= 2000 && codeNumber < 3000) return ERROR_CATEGORIES.BUSINESS;
    if (codeNumber >= 3000 && codeNumber < 4000) return ERROR_CATEGORIES.CHAIN;
    if (codeNumber >= 4000 && codeNumber < 5000) return ERROR_CATEGORIES.NETWORK;
    if (codeNumber >= 5000 && codeNumber < 6000) return ERROR_CATEGORIES.THIRD_PARTY;

    return ERROR_CATEGORIES.SYSTEM; // Default fallback
  }

  /**
   * Convert error to JSON for logging/serialization
   */
  toJSON(): Record<string, any> {
    return {
      name: this.name,
      code: this.code,
      category: this.category,
      message: this.message,
      context: this.context,
      isOperational: this.isOperational,
      httpStatusCode: this.httpStatusCode,
      stack: this.stack,
      originalError: this.originalError ? {
        name: this.originalError.name,
        message: this.originalError.message,
        stack: this.originalError.stack,
      } : undefined,
    };
  }

  /**
   * Convert error to plain object (without stack traces)
   */
  toObject(): Record<string, any> {
    const json = this.toJSON();
    delete json.stack;
    delete json.originalError?.stack;
    return json;
  }
}

// ============================================================================
// Specific Error Classes
// ============================================================================

/**
 * System-level errors
 */
export class SystemError extends FinAIError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    originalError?: Error
  ) {
    super(code, message, context || {}, true, 500, originalError);
  }
}

/**
 * Configuration errors
 */
export class ConfigurationError extends SystemError {
  constructor(
    message: string,
    field?: string,
    originalError?: Error
  ) {
    super(
      ERROR_CODES.CONFIG_INVALID,
      message,
      { metadata: { field } },
      originalError
    );
  }
}

/**
 * Validation errors
 */
export class ValidationError extends SystemError {
  constructor(
    message: string,
    field?: string,
    value?: any,
    originalError?: Error
  ) {
    super(
      ERROR_CODES.VALIDATION_FAILED,
      message,
      {
        metadata: {
          field,
          value: typeof value === 'object' ? JSON.stringify(value) : value
        }
      },
      originalError
    );
  }
}

/**
 * Business logic errors
 */
export class BusinessError extends FinAIError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    httpStatusCode = 400
  ) {
    super(code, message, context, true, httpStatusCode);
  }
}

/**
 * Payment-specific errors
 */
export class PaymentError extends BusinessError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    public readonly paymentId?: string,
    public readonly amount?: string | number
  ) {
    super(code, message, { ...context, paymentId, amount }, 402);
  }
}

/**
 * Authorization errors
 */
export class AuthorizationError extends BusinessError {
  constructor(
    message: string,
    context?: Partial<ErrorContext>
  ) {
    super(ERROR_CODES.AUTHORIZATION_DENIED, message, context, 403);
  }
}

/**
 * Chain-specific errors
 */
export class ChainError extends FinAIError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    public readonly chainId?: string,
    originalError?: Error
  ) {
    super(code, message, { ...context, chainId }, true, 502, originalError);
  }
}

/**
 * Network/RPC errors
 */
export class NetworkError extends FinAIError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    public readonly url?: string,
    originalError?: Error
  ) {
    super(code, message, { ...context, metadata: { url } }, true, 502, originalError);
  }
}

/**
 * Protocol-specific errors
 */
export class ProtocolError extends FinAIError {
  constructor(
    code: ErrorCode,
    message: string,
    context?: Partial<ErrorContext>,
    public readonly scheme?: string,
    public readonly network?: string
  ) {
    super(
      code,
      message,
      { ...context, scheme, networkId: network },
      true,
      400
    );
  }
}

// ============================================================================
// Error Handler Interface
// ============================================================================

/**
 * Error handler function type
 */
export type ErrorHandlerFunction = (
  error: FinAIError,
  context?: any
) => Promise<any>;

/**
 * Error handler interface
 */
export interface ErrorHandler {
  /**
   * Register an error handler for a specific error code
   */
  registerHandler(code: ErrorCode, handler: ErrorHandlerFunction): void;

  /**
   * Handle an error
   */
  handle(error: FinAIError, context?: any): Promise<any>;

  /**
   * Get registered handlers
   */
  getHandlers(): Map<ErrorCode, ErrorHandlerFunction>;
}

// ============================================================================
// Error Recovery and Retry
// ============================================================================

/**
 * Retry options
 */
export const RetryOptionsSchema = z.object({
  maxAttempts: z.number().int().min(1).default(3),
  baseDelay: z.number().int().min(0).default(1000), // milliseconds
  maxDelay: z.number().int().min(0).default(30000),
  backoffFactor: z.number().min(1).default(2),
  retryableErrors: z.array(z.string()).default([
    ERROR_CODES.NETWORK_TIMEOUT,
    ERROR_CODES.NETWORK_UNAVAILABLE,
    ERROR_CODES.RPC_REQUEST_FAILED,
    ERROR_CODES.CHAIN_CONNECTION_FAILED,
  ]),
});

export type RetryOptions = z.infer<typeof RetryOptionsSchema>;

/**
 * Retry result
 */
export const RetryResultSchema = z.object({
  success: z.boolean(),
  attempts: z.number(),
  totalDuration: z.number(),
  errors: z.array(z.object({
    attempt: z.number(),
    error: z.any(),
    timestamp: z.date(),
  })),
  finalResult: z.any().optional(),
});

export type RetryResult<T = any> = {
  success: boolean;
  attempts: number;
  totalDuration: number;
  errors: Array<{
    attempt: number;
    error: any;
    timestamp: Date;
  }>;
  finalResult?: T;
};

// ============================================================================
// Error Metrics and Monitoring
// ============================================================================

/**
 * Error metrics
 */
export const ErrorMetricsSchema = z.object({
  totalErrors: z.number(),
  errorsByCode: z.record(z.number()),
  errorsByCategory: z.record(z.number()),
  recentErrors: z.array(z.object({
    code: z.string(),
    timestamp: z.date(),
    context: ErrorContextSchema.partial(),
  })),
  averageResolutionTime: z.number().optional(),
});

export type ErrorMetrics = z.infer<typeof ErrorMetricsSchema>;

/**
 * Error monitoring interface
 */
export interface ErrorMonitor {
  /**
   * Record an error
   */
  recordError(error: FinAIError): void;

  /**
   * Get error metrics
   */
  getMetrics(): ErrorMetrics;

  /**
   * Reset metrics
   */
  resetMetrics(): void;

  /**
   * Get errors by code
   */
  getErrorsByCode(code: ErrorCode): FinAIError[];
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if an error is retryable
 */
export function isRetryableError(error: FinAIError, retryableCodes: ErrorCode[]): boolean {
  return retryableCodes.includes(error.code) && error.isOperational;
}

/**
 * Create an error from an unknown error
 */
export function createFinAIError(
  error: unknown,
  defaultCode: ErrorCode = ERROR_CODES.UNEXPECTED_ERROR,
  context?: Partial<ErrorContext>
): FinAIError {
  if (error instanceof FinAIError) {
    return error;
  }

  const originalError = error instanceof Error ? error : new Error(String(error));

  return new SystemError(
    defaultCode,
    originalError.message,
    context,
    originalError
  );
}

/**
 * Assert a condition and throw an error if false
 */
export function assert(
  condition: boolean,
  code: ErrorCode,
  message: string,
  context?: Partial<ErrorContext>
): asserts condition {
  if (!condition) {
    throw new SystemError(code, message, context);
  }
}

// ============================================================================
// Export all schemas for validation
// ============================================================================

export const ErrorSchemas = {
  ErrorContext: ErrorContextSchema,
  RetryOptions: RetryOptionsSchema,
  RetryResult: RetryResultSchema,
  ErrorMetrics: ErrorMetricsSchema,
} as const;
