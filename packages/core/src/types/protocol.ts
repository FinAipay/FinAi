/**
 * FinAI Payment Protocol Core Types
 *
 * This file defines the core data types for the x402 payment protocol.
 * All types are strictly compliant with the x402 v1 specification.
 */

import { z } from 'zod';

// Re-export constants
export { X402_VERSION, SUPPORTED_X402_VERSIONS, PAYMENT_SCHEMES } from '../constants';
export type { X402Version, PaymentScheme } from '../constants';

// ============================================================================
// Core Protocol Types
// ============================================================================

/**
 * x402 Payment Required Response
 *
 * The response sent by a resource server when payment is required.
 * Compliant with x402 v1 specification.
 */
export const PaymentRequiredResponseSchema = z.object({
  // Version of the x402 payment protocol
  x402Version: z.number().int().min(1).max(1), // Currently only v1 is supported

  // List of payment requirements that the resource server accepts
  accepts: z.array(z.lazy(() => PaymentRequirementsSchema)).optional(),

  // Error from the resource server (specific enum values)
  error: z.enum([
    "insufficient_funds",
    "invalid_exact_evm_payload_authorization_valid_after",
    "invalid_exact_evm_payload_authorization_valid_before",
    "invalid_exact_evm_payload_authorization_value",
    "invalid_exact_evm_payload_signature",
    "invalid_exact_evm_payload_recipient_mismatch",
    "invalid_exact_permit_evm_payload_deadline",
    "invalid_exact_permit_evm_payload_signature",
    "invalid_exact_permit_evm_payload_amount",
    "invalid_exact_permit_evm_payload_nonce",
    "invalid_exact_permit_evm_payload_router_contract",
    "invalid_exact_svm_payload_transaction",
    "invalid_exact_svm_payload_transaction_amount_mismatch",
    "invalid_exact_svm_payload_transaction_create_ata_instruction",
    "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee",
    "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset",
    "invalid_exact_svm_payload_transaction_instructions",
    "invalid_exact_svm_payload_transaction_instructions_length",
    "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction",
    "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction",
    "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high",
    "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked",
    "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked",
    "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts",
    "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds",
    "invalid_exact_svm_payload_transaction_not_a_transfer_instruction",
    "invalid_exact_svm_payload_transaction_receiver_ata_not_found",
    "invalid_exact_svm_payload_transaction_sender_ata_not_found",
    "invalid_exact_svm_payload_transaction_simulation_failed",
    "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata",
    "invalid_network",
    "invalid_payload",
    "invalid_payment_requirements",
    "invalid_scheme",
    "invalid_payment",
    "payment_expired",
    "unsupported_scheme",
    "invalid_x402_version",
    "invalid_transaction_state",
    "invalid_x402_version",
    "settle_exact_svm_block_height_exceeded",
    "settle_exact_svm_transaction_confirmation_timed_out",
    "unsupported_scheme",
    "unexpected_settle_error",
    "unexpected_verify_error",
  ]).optional(),

  // Payer address (optional)
  payer: z.string().optional(),
});

export type PaymentRequiredResponse = z.infer<typeof PaymentRequiredResponseSchema>;

/**
 * Payment Requirements
 *
 * Defines what payment is required for a resource.
 * Compliant with x402 v1 specification.
 */
export const PaymentRequirementsSchema = z.object({
  // Scheme of the payment protocol to use
  scheme: z.enum(['exact', 'exact-permit']),

  // Network of the blockchain to send payment on (supports both names and chain IDs)
  network: z.union([
    z.string().min(1), // Allow any string for network names/IDs
    z.string().regex(/^\d+$/), // Allow numeric chain IDs as strings
  ]),

  // Maximum amount required to pay for the resource in atomic units of the asset
  maxAmountRequired: z.string().refine((val) => {
    // Must be a valid integer string
    const num = Number(val);
    return !isNaN(num) && Number.isInteger(num) && num >= 0;
  }),

  // URL of resource to pay for
  resource: z.string().url(),

  // Description of the resource
  description: z.string(),

  // MIME type of the resource response
  mimeType: z.string().optional(),

  // Output schema of the resource response
  outputSchema: z.record(z.any()).optional(),

  // Address to pay value to
  payTo: z.string().min(1),

  // Maximum time in seconds for the resource server to respond
  maxTimeoutSeconds: z.number().int().min(0),

  // Address of the EIP-3009 compliant ERC20 contract
  asset: z.string().min(1),

  // Extra information about the payment details specific to the scheme
  extra: z.record(z.any()).optional(),
});

export type PaymentRequirements = z.infer<typeof PaymentRequirementsSchema>;

/**
 * Payment Payload
 *
 * The payment data sent by the client in the X-PAYMENT header.
 * Compliant with x402 v1 specification.
 */
export const PaymentPayloadSchema = z.object({
  // Version of the x402 payment protocol
  x402Version: z.number().int().min(1).max(1), // Currently only v1 is supported

  // Scheme of the payment protocol to use
  scheme: z.enum(['exact', 'exact-permit']),

  // Network id of the blockchain to send payment on
  network: z.string().min(1),

  // Payload is scheme dependent
  payload: z.record(z.any()),
});

export type PaymentPayload = z.infer<typeof PaymentPayloadSchema>;

// ============================================================================
// Facilitator API Types
// ============================================================================

/**
 * Facilitator Verification Request
 *
 * Request sent to facilitator's /verify endpoint.
 */
export const FacilitatorVerifyRequestSchema = z.object({
  x402Version: z.number().int().min(1).max(1), // Currently only v1 is supported
  paymentPayload: PaymentPayloadSchema,
  paymentRequirements: PaymentRequirementsSchema,
});

export type FacilitatorVerifyRequest = z.infer<typeof FacilitatorVerifyRequestSchema>;

/**
 * Facilitator Verification Response
 *
 * Response from facilitator's /verify endpoint.
 */
export const FacilitatorVerifyResponseSchema = z.object({
  isValid: z.boolean(),
  invalidReason: z.string().optional().nullable(),
});

export type FacilitatorVerifyResponse = z.infer<typeof FacilitatorVerifyResponseSchema>;

/**
 * Facilitator Settlement Request
 *
 * Request sent to facilitator's /settle endpoint.
 */
export const FacilitatorSettleRequestSchema = z.object({
  x402Version: z.number().int().min(1).max(1), // Currently only v1 is supported
  paymentPayload: PaymentPayloadSchema,
  paymentRequirements: PaymentRequirementsSchema,
});

export type FacilitatorSettleRequest = z.infer<typeof FacilitatorSettleRequestSchema>;

/**
 * Facilitator Settlement Response
 *
 * Response from facilitator's /settle endpoint.
 */
export const FacilitatorSettleResponseSchema = z.object({
  // Whether the payment was successful
  success: z.boolean(),

  // Error message from the facilitator server
  error: z.string().optional().nullable(),

  // Transaction hash of the settled payment
  txHash: z.string().optional().nullable(),

  // Network id of the blockchain the payment was settled on
  networkId: z.string().optional().nullable(),
});

export type FacilitatorSettleResponse = z.infer<typeof FacilitatorSettleResponseSchema>;

/**
 * Supported Payment Kinds
 *
 * Response from facilitator's /supported endpoint.
 */
export const SupportedPaymentKindsSchema = z.object({
  kinds: z.array(z.object({
    scheme: z.enum(['exact', 'exact-permit']),
    network: z.string(),
  })),
});

export type SupportedPaymentKinds = z.infer<typeof SupportedPaymentKindsSchema>;

// ============================================================================
// HTTP Headers and Encoding
// ============================================================================

/**
 * X-PAYMENT header value
 *
 * Base64 encoded JSON string containing the PaymentPayload.
 */
export type XPaymentHeader = string;

/**
 * X-PAYMENT-RESPONSE header value
 *
 * Base64 encoded JSON string containing settlement details.
 */
export type XPaymentResponseHeader = string;

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Generic API Response wrapper
 */
export const ApiResponseSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.string().optional(),
  timestamp: z.number().optional(),
});

export type ApiResponse<T = any> = {
  success: boolean;
  data?: T;
  error?: string;
  timestamp?: number;
};

/**
 * Validation Result
 */
export const ValidationResultSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(z.object({
    field: z.string(),
    message: z.string(),
    code: z.string().optional(),
  })).optional(),
});

export type ValidationResult = z.infer<typeof ValidationResultSchema>;
