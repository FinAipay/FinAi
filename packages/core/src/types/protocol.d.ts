import { z } from 'zod';
export { X402_VERSION, SUPPORTED_X402_VERSIONS, PAYMENT_SCHEMES } from '../constants';
export type { X402Version, PaymentScheme } from '../constants';
export declare const PaymentRequiredResponseSchema: z.ZodObject<{
    x402Version: z.ZodNumber;
    accepts: z.ZodOptional<z.ZodArray<z.ZodLazy<z.ZodObject<{
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodUnion<[z.ZodString, z.ZodString]>;
        maxAmountRequired: z.ZodEffects<z.ZodString, string, string>;
        resource: z.ZodString;
        description: z.ZodString;
        outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        payTo: z.ZodString;
        maxTimeoutSeconds: z.ZodNumber;
        asset: z.ZodString;
        extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }>>, "many">>;
    error: z.ZodOptional<z.ZodEnum<["insufficient_funds", "invalid_exact_evm_payload_authorization_valid_after", "invalid_exact_evm_payload_authorization_valid_before", "invalid_exact_evm_payload_authorization_value", "invalid_exact_evm_payload_signature", "invalid_exact_evm_payload_recipient_mismatch", "invalid_exact_permit_evm_payload_deadline", "invalid_exact_permit_evm_payload_signature", "invalid_exact_permit_evm_payload_amount", "invalid_exact_permit_evm_payload_nonce", "invalid_exact_permit_evm_payload_router_contract", "invalid_exact_svm_payload_transaction", "invalid_exact_svm_payload_transaction_amount_mismatch", "invalid_exact_svm_payload_transaction_create_ata_instruction", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset", "invalid_exact_svm_payload_transaction_instructions", "invalid_exact_svm_payload_transaction_instructions_length", "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high", "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked", "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked", "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts", "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds", "invalid_exact_svm_payload_transaction_not_a_transfer_instruction", "invalid_exact_svm_payload_transaction_receiver_ata_not_found", "invalid_exact_svm_payload_transaction_sender_ata_not_found", "invalid_exact_svm_payload_transaction_simulation_failed", "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata", "invalid_network", "invalid_payload", "invalid_payment_requirements", "invalid_scheme", "invalid_payment", "payment_expired", "unsupported_scheme", "invalid_x402_version", "invalid_transaction_state", "invalid_x402_version", "settle_exact_svm_block_height_exceeded", "settle_exact_svm_transaction_confirmation_timed_out", "unsupported_scheme", "unexpected_settle_error", "unexpected_verify_error"]>>;
    payer: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    x402Version: number;
    accepts?: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }[] | undefined;
    error?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_permit_evm_payload_router_contract" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "payment_expired" | "unsupported_scheme" | "invalid_x402_version" | "invalid_transaction_state" | "settle_exact_svm_block_height_exceeded" | "settle_exact_svm_transaction_confirmation_timed_out" | "unexpected_settle_error" | "unexpected_verify_error" | undefined;
    payer?: string | undefined;
}, {
    x402Version: number;
    accepts?: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }[] | undefined;
    error?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_permit_evm_payload_router_contract" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "payment_expired" | "unsupported_scheme" | "invalid_x402_version" | "invalid_transaction_state" | "settle_exact_svm_block_height_exceeded" | "settle_exact_svm_transaction_confirmation_timed_out" | "unexpected_settle_error" | "unexpected_verify_error" | undefined;
    payer?: string | undefined;
}>;
export type PaymentRequiredResponse = z.infer<typeof PaymentRequiredResponseSchema>;
export declare const PaymentRequirementsSchema: z.ZodObject<{
    scheme: z.ZodEnum<["exact", "exact-permit"]>;
    network: z.ZodUnion<[z.ZodString, z.ZodString]>;
    maxAmountRequired: z.ZodEffects<z.ZodString, string, string>;
    resource: z.ZodString;
    description: z.ZodString;
    outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    payTo: z.ZodString;
    maxTimeoutSeconds: z.ZodNumber;
    asset: z.ZodString;
    extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
}, "strip", z.ZodTypeAny, {
    scheme: "exact" | "exact-permit";
    network: string;
    maxAmountRequired: string;
    resource: string;
    description: string;
    payTo: string;
    maxTimeoutSeconds: number;
    asset: string;
    outputSchema?: Record<string, any> | undefined;
    extra?: Record<string, any> | undefined;
}, {
    scheme: "exact" | "exact-permit";
    network: string;
    maxAmountRequired: string;
    resource: string;
    description: string;
    payTo: string;
    maxTimeoutSeconds: number;
    asset: string;
    outputSchema?: Record<string, any> | undefined;
    extra?: Record<string, any> | undefined;
}>;
export type PaymentRequirements = z.infer<typeof PaymentRequirementsSchema>;
export declare const PaymentPayloadSchema: z.ZodObject<{
    x402Version: z.ZodNumber;
    scheme: z.ZodEnum<["exact", "exact-permit"]>;
    network: z.ZodString;
    payload: z.ZodRecord<z.ZodString, z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    x402Version: number;
    scheme: "exact" | "exact-permit";
    network: string;
    payload: Record<string, any>;
}, {
    x402Version: number;
    scheme: "exact" | "exact-permit";
    network: string;
    payload: Record<string, any>;
}>;
export type PaymentPayload = z.infer<typeof PaymentPayloadSchema>;
export declare const FacilitatorVerifyRequestSchema: z.ZodObject<{
    x402Version: z.ZodNumber;
    paymentPayload: z.ZodObject<{
        x402Version: z.ZodNumber;
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodString;
        payload: z.ZodRecord<z.ZodString, z.ZodAny>;
    }, "strip", z.ZodTypeAny, {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    }, {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    }>;
    paymentRequirements: z.ZodObject<{
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodUnion<[z.ZodString, z.ZodString]>;
        maxAmountRequired: z.ZodEffects<z.ZodString, string, string>;
        resource: z.ZodString;
        description: z.ZodString;
        outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        payTo: z.ZodString;
        maxTimeoutSeconds: z.ZodNumber;
        asset: z.ZodString;
        extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    x402Version: number;
    paymentPayload: {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    };
    paymentRequirements: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    };
}, {
    x402Version: number;
    paymentPayload: {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    };
    paymentRequirements: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    };
}>;
export type FacilitatorVerifyRequest = z.infer<typeof FacilitatorVerifyRequestSchema>;
export declare const FacilitatorVerifyResponseSchema: z.ZodObject<{
    isValid: z.ZodBoolean;
    invalidReason: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    isValid: boolean;
    invalidReason?: string | null | undefined;
}, {
    isValid: boolean;
    invalidReason?: string | null | undefined;
}>;
export type FacilitatorVerifyResponse = z.infer<typeof FacilitatorVerifyResponseSchema>;
export declare const FacilitatorSettleRequestSchema: z.ZodObject<{
    x402Version: z.ZodNumber;
    paymentPayload: z.ZodObject<{
        x402Version: z.ZodNumber;
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodString;
        payload: z.ZodRecord<z.ZodString, z.ZodAny>;
    }, "strip", z.ZodTypeAny, {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    }, {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    }>;
    paymentRequirements: z.ZodObject<{
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodUnion<[z.ZodString, z.ZodString]>;
        maxAmountRequired: z.ZodEffects<z.ZodString, string, string>;
        resource: z.ZodString;
        description: z.ZodString;
        outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        payTo: z.ZodString;
        maxTimeoutSeconds: z.ZodNumber;
        asset: z.ZodString;
        extra: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }, {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    x402Version: number;
    paymentPayload: {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    };
    paymentRequirements: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    };
}, {
    x402Version: number;
    paymentPayload: {
        x402Version: number;
        scheme: "exact" | "exact-permit";
        network: string;
        payload: Record<string, any>;
    };
    paymentRequirements: {
        scheme: "exact" | "exact-permit";
        network: string;
        maxAmountRequired: string;
        resource: string;
        description: string;
        payTo: string;
        maxTimeoutSeconds: number;
        asset: string;
        outputSchema?: Record<string, any> | undefined;
        extra?: Record<string, any> | undefined;
    };
}>;
export type FacilitatorSettleRequest = z.infer<typeof FacilitatorSettleRequestSchema>;
export declare const FacilitatorSettleResponseSchema: z.ZodObject<{
    success: z.ZodBoolean;
    error: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    txHash: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    networkId: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    success: boolean;
    error?: string | null | undefined;
    txHash?: string | null | undefined;
    networkId?: string | null | undefined;
}, {
    success: boolean;
    error?: string | null | undefined;
    txHash?: string | null | undefined;
    networkId?: string | null | undefined;
}>;
export type FacilitatorSettleResponse = z.infer<typeof FacilitatorSettleResponseSchema>;
export declare const SupportedPaymentKindsSchema: z.ZodObject<{
    kinds: z.ZodArray<z.ZodObject<{
        scheme: z.ZodEnum<["exact", "exact-permit"]>;
        network: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        scheme: "exact" | "exact-permit";
        network: string;
    }, {
        scheme: "exact" | "exact-permit";
        network: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    kinds: {
        scheme: "exact" | "exact-permit";
        network: string;
    }[];
}, {
    kinds: {
        scheme: "exact" | "exact-permit";
        network: string;
    }[];
}>;
export type SupportedPaymentKinds = z.infer<typeof SupportedPaymentKindsSchema>;
export type XPaymentHeader = string;
export type XPaymentResponseHeader = string;
export declare const ApiResponseSchema: z.ZodObject<{
    success: z.ZodBoolean;
    data: z.ZodOptional<z.ZodAny>;
    error: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    success: boolean;
    error?: string | undefined;
    data?: any;
    timestamp?: number | undefined;
}, {
    success: boolean;
    error?: string | undefined;
    data?: any;
    timestamp?: number | undefined;
}>;
export type ApiResponse<T = any> = {
    success: boolean;
    data?: T;
    error?: string;
    timestamp?: number;
};
export declare const ValidationResultSchema: z.ZodObject<{
    isValid: z.ZodBoolean;
    errors: z.ZodOptional<z.ZodArray<z.ZodObject<{
        field: z.ZodString;
        message: z.ZodString;
        code: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        message: string;
        field: string;
        code?: string | undefined;
    }, {
        message: string;
        field: string;
        code?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    isValid: boolean;
    errors?: {
        message: string;
        field: string;
        code?: string | undefined;
    }[] | undefined;
}, {
    isValid: boolean;
    errors?: {
        message: string;
        field: string;
        code?: string | undefined;
    }[] | undefined;
}>;
export type ValidationResult = z.infer<typeof ValidationResultSchema>;
//# sourceMappingURL=protocol.d.ts.map