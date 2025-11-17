import { z } from 'zod';
export { X402_VERSION, SUPPORTED_X402_VERSIONS, PAYMENT_SCHEMES } from '../constants';
export const PaymentRequiredResponseSchema = z.object({
    x402Version: z.number().int().min(1).max(1),
    accepts: z.array(z.lazy(() => PaymentRequirementsSchema)).optional(),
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
    payer: z.string().optional(),
});
export const PaymentRequirementsSchema = z.object({
    scheme: z.enum(['exact', 'exact-permit']),
    network: z.union([
        z.string().min(1),
        z.string().regex(/^\d+$/),
    ]),
    maxAmountRequired: z.string().refine((val) => {
        const num = Number(val);
        return !isNaN(num) && Number.isInteger(num) && num >= 0;
    }),
    resource: z.string().url(),
    description: z.string(),
    outputSchema: z.record(z.any()).optional(),
    payTo: z.string().min(1),
    maxTimeoutSeconds: z.number().int().min(0),
    asset: z.string().min(1),
    extra: z.record(z.any()).optional(),
});
export const PaymentPayloadSchema = z.object({
    x402Version: z.number().int().min(1).max(1),
    scheme: z.enum(['exact', 'exact-permit']),
    network: z.string().min(1),
    payload: z.record(z.any()),
});
export const FacilitatorVerifyRequestSchema = z.object({
    x402Version: z.number().int().min(1).max(1),
    paymentPayload: PaymentPayloadSchema,
    paymentRequirements: PaymentRequirementsSchema,
});
export const FacilitatorVerifyResponseSchema = z.object({
    isValid: z.boolean(),
    invalidReason: z.string().optional().nullable(),
});
export const FacilitatorSettleRequestSchema = z.object({
    x402Version: z.number().int().min(1).max(1),
    paymentPayload: PaymentPayloadSchema,
    paymentRequirements: PaymentRequirementsSchema,
});
export const FacilitatorSettleResponseSchema = z.object({
    success: z.boolean(),
    error: z.string().optional().nullable(),
    txHash: z.string().optional().nullable(),
    networkId: z.string().optional().nullable(),
});
export const SupportedPaymentKindsSchema = z.object({
    kinds: z.array(z.object({
        scheme: z.enum(['exact', 'exact-permit']),
        network: z.string(),
    })),
});
export const ApiResponseSchema = z.object({
    success: z.boolean(),
    data: z.any().optional(),
    error: z.string().optional(),
    timestamp: z.number().optional(),
});
export const ValidationResultSchema = z.object({
    isValid: z.boolean(),
    errors: z.array(z.object({
        field: z.string(),
        message: z.string(),
        code: z.string().optional(),
    })).optional(),
});
//# sourceMappingURL=protocol.js.map