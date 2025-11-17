import { z } from 'zod';
export const PAYMENT_SCHEME_CAPABILITIES = [
    'verification',
    'settlement',
    'gasless',
    'permit',
    'batch',
];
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
    payer: z.string().optional(),
});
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
    payer: z.string().optional(),
    transaction: z.string(),
    network: z.string(),
});
export const CostEstimateSchema = z.object({
    gasLimit: z.union([z.string(), z.number()]),
    gasPrice: z.union([z.string(), z.number()]),
    totalCost: z.union([z.string(), z.number()]),
    currency: z.string(),
    details: z.record(z.any()).optional(),
});
export const SimulationResultSchema = z.object({
    success: z.boolean(),
    gasUsed: z.union([z.string(), z.number()]).optional(),
    error: z.string().optional(),
    logs: z.array(z.record(z.any())).optional(),
    returnValue: z.any().optional(),
});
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
export const ExactSVMPayloadSchema = z.object({
    transaction: z.any(),
});
export const BatchPaymentPayloadSchema = z.object({
    payments: z.array(z.any()),
    options: z.object({
        sequential: z.boolean().optional().default(true),
        maxFailures: z.number().int().min(0).optional().default(0),
    }).optional(),
});
export const BatchSettleResultSchema = z.object({
    overallSuccess: z.boolean(),
    results: z.array(z.any()),
    successfulPayments: z.number(),
    failedPayments: z.number(),
    totalGasUsed: z.union([z.string(), z.number()]).optional(),
    timestamp: z.date().optional(),
});
export class PaymentSchemeBuilder {
    scheme = '';
    supportedChainTypes = [];
    supportedNetworks = [];
    supportedTokenStandards = [];
    capabilities = [];
    constructor(scheme) {
        this.scheme = scheme;
    }
    supportsChains(...chainTypes) {
        this.supportedChainTypes = chainTypes;
        return this;
    }
    supportsNetworks(...networks) {
        this.supportedNetworks = networks;
        return this;
    }
    supportsTokens(...standards) {
        this.supportedTokenStandards = standards;
        return this;
    }
    withCapabilities(...capabilities) {
        this.capabilities = capabilities;
        return this;
    }
    build(handlers) {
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
};
//# sourceMappingURL=schemes.js.map