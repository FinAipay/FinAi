/**
 * FinAI Client SDK
 */

export { PaymentClient } from './client';

export type {
  PaymentClientConfig,
  PaymentRequest,
  PaymentResult,
} from './client';

// Re-export commonly used types from core
export type {
  PaymentRequirements,
  PaymentPayload,
  Signer,
  FinAIError,
} from '@finai/core';
