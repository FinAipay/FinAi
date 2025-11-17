/**
 * FinAI Core Package
 *
 * This package provides the core types, interfaces, and constants
 * for the FinAI payment protocol implementation.
 */

// Export constants
export * from './constants';

// Export protocol types
export * from './types/protocol';

// Export chain abstraction interfaces
export * from './types/chains';

// Export payment scheme interfaces
export * from './types/schemes';

// Export error system
export * from './types/errors';

// Re-export commonly used types for convenience
export type {
  // Protocol types
  PaymentRequiredResponse,
  PaymentRequirements,
  PaymentPayload,
} from './types/protocol';

export type {
  // Chain types
  ChainInfo,
  TokenInfo,
  ChainClient,
  Signer,
  ChainRegistry,
  TokenRegistry,
  ChainType,
  TokenStandard,
} from './types/chains';

export type {
  // Scheme types
  PaymentSchemeHandler,
  PaymentSchemeRegistry,
  VerifyResult,
  SettleResult,
} from './types/schemes';

// Error classes and types
export {
  FinAIError,
  SystemError,
  ConfigurationError,
  ValidationError,
  BusinessError,
  PaymentError,
  AuthorizationError,
  ChainError,
  NetworkError,
  ProtocolError,
  createFinAIError,
  isRetryableError,
  assert,
  ERROR_CODES,
  ERROR_CATEGORIES,
} from './types/errors';

export type {
  ErrorCode,
  ErrorCategory,
  ErrorContext,
  ErrorHandler,
  ErrorHandlerFunction,
  ErrorMonitor,
  ErrorMetrics,
  RetryOptions,
  RetryResult,
} from './types/errors';
