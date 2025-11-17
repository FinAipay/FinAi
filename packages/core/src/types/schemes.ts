/**
 * FinAI Payment Scheme Interfaces
 *
 * This file defines the abstract interfaces for payment schemes.
 * Payment schemes define how money is moved on different blockchains.
 */

import { z } from 'zod';
import type { PaymentRequirements, PaymentPayload } from './protocol';
import type { ChainClient, Signer } from './chains';

// ============================================================================
// Payment Scheme Types
// ============================================================================

/**
 * Payment scheme capabilities
 */
export const PAYMENT_SCHEME_CAPABILITIES = [
  'verification',    // Can verify payments
  'settlement',      // Can settle payments
  'gasless',         // Client doesn't need to pay gas
  'permit',          // Supports permit-based authorization
  'batch',           // Supports batch payments
] as const;

export type PaymentSchemeCapability = typeof PAYMENT_SCHEME_CAPABILITIES[number];

// ============================================================================
// Verification and Settlement Results
// ============================================================================

/**
 * Payment verification result (x402 compliant)
 */
export const VerifyResultSchema = z.object({
  isValid: z.boolean(),
  invalidReason: z.enum([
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
    "invalid_exact_permit_evm_router_contract",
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
    "network_unavailable",
    "chain_error",
    "timeout",
    "internal_error"
  ]).optional(),
  payer: z.string().optional(), // EVM or SVM address
});

export type VerifyResult = z.infer<typeof VerifyResultSchema>;

/**
 * Payment settlement result (x402 compliant)
 */
export const SettleResultSchema = z.object({
  success: z.boolean(),
  errorReason: z.enum([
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
    "invalid_exact_permit_evm_router_contract",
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
    "network_unavailable",
    "chain_error",
    "timeout",
    "internal_error"
  ]).optional(),
  payer: z.string().optional(), // EVM or SVM address
  transaction: z.string(), // Transaction hash
  network: z.string(), // Network identifier
});

export type SettleResult = z.infer<typeof SettleResultSchema>;

/**
 * Cost estimation result
 */
export const CostEstimateSchema = z.object({
  gasLimit: z.union([z.string(), z.number()]),
  gasPrice: z.union([z.string(), z.number()]),
  totalCost: z.union([z.string(), z.number()]),
  currency: z.string(), // e.g., 'ETH', 'SOL'
  details: z.record(z.any()).optional(),
});

export type CostEstimate = z.infer<typeof CostEstimateSchema>;

/**
 * Payment simulation result
 */
export const SimulationResultSchema = z.object({
  success: z.boolean(),
  gasUsed: z.union([z.string(), z.number()]).optional(),
  error: z.string().optional(),
  logs: z.array(z.record(z.any())).optional(),
  returnValue: z.any().optional(),
});

export type SimulationResult = z.infer<typeof SimulationResultSchema>;

// ============================================================================
// Payment Scheme Handler Interface
// ============================================================================

/**
 * Payment scheme handler interface
 *
 * Each payment scheme must implement this interface to handle
 * verification and settlement of payments.
 */
export interface PaymentSchemeHandler {
  /**
   * Payment scheme identifier
   */
  readonly scheme: string;

  /**
   * Supported chain types for this scheme
   */
  readonly supportedChainTypes: string[];

  /**
   * Supported networks (chain IDs) for this scheme
   */
  readonly supportedNetworks: string[];

  /**
   * Supported token standards for this scheme
   */
  readonly supportedTokenStandards: string[];

  /**
   * Capabilities of this payment scheme
   */
  readonly capabilities: PaymentSchemeCapability[];

  /**
   * Verify a payment payload against requirements
   *
   * @param payload Payment payload to verify
   * @param requirements Payment requirements
   * @param client Chain client for blockchain interactions
   * @param signer Optional signer for transaction simulation
   * @returns Verification result
   */
  verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
    client: ChainClient,
    signer?: Signer
  ): Promise<VerifyResult>;

  /**
   * Settle/execute a payment
   *
   * @param payload Payment payload to settle
   * @param requirements Payment requirements
   * @param client Chain client for blockchain interactions
   * @param signer Signer for transaction execution
   * @returns Settlement result
   */
  settle(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
    client: ChainClient,
    signer: Signer
  ): Promise<SettleResult>;

  /**
   * Estimate the cost of settling a payment
   *
   * @param payload Payment payload
   * @param requirements Payment requirements
   * @param client Chain client
   * @returns Cost estimate
   */
  estimateCost(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
    client: ChainClient
  ): Promise<CostEstimate>;

  /**
   * Simulate a payment execution
   *
   * @param payload Payment payload
   * @param requirements Payment requirements
   * @param client Chain client
   * @param signer Optional signer for simulation
   * @returns Simulation result
   */
  simulate?(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
    client: ChainClient,
    signer?: Signer
  ): Promise<SimulationResult>;

  /**
   * Create a payment payload for the given requirements
   *
   * @param requirements Payment requirements
   * @param signer Signer to create the payment
   * @param options Additional options for payload creation
   * @returns Payment payload
   */
  createPayload?(
    requirements: PaymentRequirements,
    signer: Signer,
    options?: Record<string, any>
  ): Promise<PaymentPayload>;

  /**
   * Validate payment requirements for this scheme
   *
   * @param requirements Payment requirements to validate
   * @returns Validation result
   */
  validateRequirements?(requirements: PaymentRequirements): Promise<VerifyResult>;
}

// ============================================================================
// Payment Scheme Registry
// ============================================================================

/**
 * Payment scheme registry for managing multiple schemes
 */
export interface PaymentSchemeRegistry {
  /**
   * Register a payment scheme handler
   * @param handlerOrScheme Payment scheme handler or scheme name
   * @param handler Payment scheme handler (if first param is scheme name)
   */
  registerScheme(handler: PaymentSchemeHandler): void;
  registerScheme(scheme: string, handler: PaymentSchemeHandler): void;

  /**
   * Get payment scheme handler by scheme name
   * @param scheme Payment scheme name
   */
  getSchemeHandler(scheme: string): PaymentSchemeHandler | undefined;

  /**
   * Get all registered scheme handlers
   */
  getAllSchemes(): PaymentSchemeHandler[];

  /**
   * Find suitable schemes for given requirements
   * @param requirements Payment requirements
   * @param chainType Chain type (evm/svm)
   * @param tokenStandard Token standard
   */
  findSuitableSchemes(
    requirements: PaymentRequirements,
    chainType: string,
    tokenStandard: string
  ): PaymentSchemeHandler[];

  /**
   * Check if a scheme is supported for given parameters
   * @param scheme Payment scheme name
   * @param network Network ID
   * @param tokenStandard Token standard
   */
  isSchemeSupported(
    scheme: string,
    network: string,
    tokenStandard: string
  ): boolean;

  /**
   * Check if a scheme supports a network (for testing compatibility)
   * @param scheme Payment scheme name
   * @param network Network ID
   */
  supportsNetwork(scheme: string, network: string): boolean;

  /**
   * Clear all registered schemes (for testing)
   */
  clearSchemes(): void;
}

// ============================================================================
// Scheme-Specific Payload Types
// ============================================================================

/**
 * Exact payment scheme payload (EVM)
 */
export const ExactEVMPayloadSchema = z.object({
  authorization: z.object({
    from: z.string(),
    to: z.string(),
    value: z.string(),
    validAfter: z.string(),
    validBefore: z.string(),
    nonce: z.string(),
    v: z.number().optional(),
    r: z.string().optional(),
    s: z.string().optional(),
  }),
});

export type ExactEVMPayload = z.infer<typeof ExactEVMPayloadSchema>;

/**
 * Exact permit payment scheme payload (EVM)
 */
export const ExactPermitEVMPayloadSchema = z.object({
  permit: z.object({
    owner: z.string(),
    spender: z.string(),
    value: z.string(),
    deadline: z.string(),
    v: z.number(),
    r: z.string(),
    s: z.string(),
  }),
  authorization: z.object({
    from: z.string(),
    to: z.string(),
    value: z.string(),
    validAfter: z.string(),
    validBefore: z.string(),
    nonce: z.string(),
  }).optional(),
});

export type ExactPermitEVMPayload = z.infer<typeof ExactPermitEVMPayloadSchema>;

/**
 * Exact payment scheme payload (SVM/Solana)
 */
export const ExactSVMPayloadSchema = z.object({
  transaction: z.any(), // Solana Transaction object
});

export type ExactSVMPayload = z.infer<typeof ExactSVMPayloadSchema>;

// ============================================================================
// Batch Payment Types
// ============================================================================

/**
 * Batch payment payload
 */
export const BatchPaymentPayloadSchema = z.object({
  payments: z.array(z.any()), // PaymentPayload[] - defined in protocol.ts
  options: z.object({
    sequential: z.boolean().optional().default(true),
    maxFailures: z.number().int().min(0).optional().default(0),
  }).optional(),
});

export type BatchPaymentPayload = z.infer<typeof BatchPaymentPayloadSchema>;

/**
 * Batch payment result
 */
export const BatchSettleResultSchema = z.object({
  overallSuccess: z.boolean(),
  results: z.array(z.any()), // SettleResult[] - defined in this file
  successfulPayments: z.number(),
  failedPayments: z.number(),
  totalGasUsed: z.union([z.string(), z.number()]).optional(),
  timestamp: z.date().optional(),
});

export type BatchSettleResult = z.infer<typeof BatchSettleResultSchema>;

// ============================================================================
// Scheme Factory and Builder
// ============================================================================

/**
 * Payment scheme factory function type
 */
export type PaymentSchemeFactory = (
  config?: Record<string, any>
) => PaymentSchemeHandler;

/**
 * Payment scheme builder for creating custom schemes
 */
export class PaymentSchemeBuilder {
  private scheme: string = '';
  private supportedChainTypes: string[] = [];
  private supportedNetworks: string[] = [];
  private supportedTokenStandards: string[] = [];
  private capabilities: PaymentSchemeCapability[] = [];

  constructor(scheme: string) {
    this.scheme = scheme;
  }

  supportsChains(...chainTypes: string[]): this {
    this.supportedChainTypes = chainTypes;
    return this;
  }

  supportsNetworks(...networks: string[]): this {
    this.supportedNetworks = networks;
    return this;
  }

  supportsTokens(...standards: string[]): this {
    this.supportedTokenStandards = standards;
    return this;
  }

  withCapabilities(...capabilities: PaymentSchemeCapability[]): this {
    this.capabilities = capabilities;
    return this;
  }

  build(
    handlers: Pick<
      PaymentSchemeHandler,
      'verify' | 'settle' | 'estimateCost'
    > &
    Partial<PaymentSchemeHandler>
  ): PaymentSchemeHandler {
    return {
      scheme: this.scheme,
      supportedChainTypes: this.supportedChainTypes,
      supportedNetworks: this.supportedNetworks,
      supportedTokenStandards: this.supportedTokenStandards,
      capabilities: this.capabilities,
      ...handlers,
    };
  }
}

// ============================================================================
// Export all schemas for validation
// ============================================================================

export const SchemeSchemas = {
  VerifyResult: VerifyResultSchema,
  SettleResult: SettleResultSchema,
  CostEstimate: CostEstimateSchema,
  SimulationResult: SimulationResultSchema,
  ExactEVMPayload: ExactEVMPayloadSchema,
  ExactPermitEVMPayload: ExactPermitEVMPayloadSchema,
  ExactSVMPayload: ExactSVMPayloadSchema,
  BatchPaymentPayload: BatchPaymentPayloadSchema,
  BatchSettleResult: BatchSettleResultSchema,
} as const;
