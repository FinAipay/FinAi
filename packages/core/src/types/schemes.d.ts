import { z } from 'zod';
import type { PaymentRequirements, PaymentPayload } from './protocol';
import type { ChainClient, Signer } from './chains';
export declare const PAYMENT_SCHEME_CAPABILITIES: readonly ["verification", "settlement", "gasless", "permit", "batch"];
export type PaymentSchemeCapability = typeof PAYMENT_SCHEME_CAPABILITIES[number];
export declare const VerifyResultSchema: z.ZodObject<{
    isValid: z.ZodBoolean;
    invalidReason: z.ZodOptional<z.ZodEnum<["insufficient_funds", "invalid_exact_evm_payload_authorization_valid_after", "invalid_exact_evm_payload_authorization_valid_before", "invalid_exact_evm_payload_authorization_value", "invalid_exact_evm_payload_signature", "invalid_exact_evm_payload_recipient_mismatch", "invalid_exact_permit_evm_payload_deadline", "invalid_exact_permit_evm_payload_signature", "invalid_exact_permit_evm_payload_amount", "invalid_exact_permit_evm_payload_nonce", "invalid_exact_permit_evm_router_contract", "invalid_exact_svm_payload_transaction", "invalid_exact_svm_payload_transaction_amount_mismatch", "invalid_exact_svm_payload_transaction_create_ata_instruction", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset", "invalid_exact_svm_payload_transaction_instructions", "invalid_exact_svm_payload_transaction_instructions_length", "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high", "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked", "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked", "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts", "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds", "invalid_exact_svm_payload_transaction_not_a_transfer_instruction", "invalid_exact_svm_payload_transaction_receiver_ata_not_found", "invalid_exact_svm_payload_transaction_sender_ata_not_found", "invalid_exact_svm_payload_transaction_simulation_failed", "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata", "invalid_network", "invalid_payload", "invalid_payment_requirements", "invalid_scheme", "invalid_payment", "network_unavailable", "chain_error", "timeout", "internal_error"]>>;
    payer: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    isValid: boolean;
    payer?: string | undefined;
    invalidReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
}, {
    isValid: boolean;
    payer?: string | undefined;
    invalidReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
}>;
export type VerifyResult = z.infer<typeof VerifyResultSchema>;
export declare const SettleResultSchema: z.ZodObject<{
    success: z.ZodBoolean;
    errorReason: z.ZodOptional<z.ZodEnum<["insufficient_funds", "invalid_exact_evm_payload_authorization_valid_after", "invalid_exact_evm_payload_authorization_valid_before", "invalid_exact_evm_payload_authorization_value", "invalid_exact_evm_payload_signature", "invalid_exact_evm_payload_recipient_mismatch", "invalid_exact_permit_evm_payload_deadline", "invalid_exact_permit_evm_payload_signature", "invalid_exact_permit_evm_payload_amount", "invalid_exact_permit_evm_payload_nonce", "invalid_exact_permit_evm_router_contract", "invalid_exact_svm_payload_transaction", "invalid_exact_svm_payload_transaction_amount_mismatch", "invalid_exact_svm_payload_transaction_create_ata_instruction", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset", "invalid_exact_svm_payload_transaction_instructions", "invalid_exact_svm_payload_transaction_instructions_length", "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high", "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked", "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked", "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts", "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds", "invalid_exact_svm_payload_transaction_not_a_transfer_instruction", "invalid_exact_svm_payload_transaction_receiver_ata_not_found", "invalid_exact_svm_payload_transaction_sender_ata_not_found", "invalid_exact_svm_payload_transaction_simulation_failed", "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata", "invalid_network", "invalid_payload", "invalid_payment_requirements", "invalid_scheme", "invalid_payment", "network_unavailable", "chain_error", "timeout", "internal_error"]>>;
    payer: z.ZodOptional<z.ZodString>;
    transaction: z.ZodString;
    network: z.ZodString;
}, "strip", z.ZodTypeAny, {
    network: string;
    success: boolean;
    transaction: string;
    payer?: string | undefined;
    errorReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
}, {
    network: string;
    success: boolean;
    transaction: string;
    payer?: string | undefined;
    errorReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
}>;
export type SettleResult = z.infer<typeof SettleResultSchema>;
export declare const CostEstimateSchema: z.ZodObject<{
    gasLimit: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    gasPrice: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    totalCost: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    currency: z.ZodString;
    details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
}, "strip", z.ZodTypeAny, {
    gasLimit: string | number;
    gasPrice: string | number;
    totalCost: string | number;
    currency: string;
    details?: Record<string, any> | undefined;
}, {
    gasLimit: string | number;
    gasPrice: string | number;
    totalCost: string | number;
    currency: string;
    details?: Record<string, any> | undefined;
}>;
export type CostEstimate = z.infer<typeof CostEstimateSchema>;
export declare const SimulationResultSchema: z.ZodObject<{
    success: z.ZodBoolean;
    gasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    error: z.ZodOptional<z.ZodString>;
    logs: z.ZodOptional<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodAny>, "many">>;
    returnValue: z.ZodOptional<z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    success: boolean;
    error?: string | undefined;
    gasUsed?: string | number | undefined;
    logs?: Record<string, any>[] | undefined;
    returnValue?: any;
}, {
    success: boolean;
    error?: string | undefined;
    gasUsed?: string | number | undefined;
    logs?: Record<string, any>[] | undefined;
    returnValue?: any;
}>;
export type SimulationResult = z.infer<typeof SimulationResultSchema>;
export interface PaymentSchemeHandler {
    readonly scheme: string;
    readonly supportedChainTypes: string[];
    readonly supportedNetworks: string[];
    readonly supportedTokenStandards: string[];
    readonly capabilities: PaymentSchemeCapability[];
    verify(payload: PaymentPayload, requirements: PaymentRequirements, client: ChainClient, signer?: Signer): Promise<VerifyResult>;
    settle(payload: PaymentPayload, requirements: PaymentRequirements, client: ChainClient, signer: Signer): Promise<SettleResult>;
    estimateCost(payload: PaymentPayload, requirements: PaymentRequirements, client: ChainClient): Promise<CostEstimate>;
    simulate?(payload: PaymentPayload, requirements: PaymentRequirements, client: ChainClient, signer?: Signer): Promise<SimulationResult>;
    createPayload?(requirements: PaymentRequirements, signer: Signer, options?: Record<string, any>): Promise<PaymentPayload>;
    validateRequirements?(requirements: PaymentRequirements): Promise<VerifyResult>;
}
export interface PaymentSchemeRegistry {
    registerScheme(handler: PaymentSchemeHandler): void;
    registerScheme(scheme: string, handler: PaymentSchemeHandler): void;
    getSchemeHandler(scheme: string): PaymentSchemeHandler | undefined;
    getAllSchemes(): PaymentSchemeHandler[];
    findSuitableSchemes(requirements: PaymentRequirements, chainType: string, tokenStandard: string): PaymentSchemeHandler[];
    isSchemeSupported(scheme: string, network: string, tokenStandard: string): boolean;
    supportsNetwork(scheme: string, network: string): boolean;
    clearSchemes(): void;
}
export declare const ExactEVMPayloadSchema: z.ZodObject<{
    authorization: z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
        value: z.ZodString;
        validAfter: z.ZodString;
        validBefore: z.ZodString;
        nonce: z.ZodString;
        v: z.ZodOptional<z.ZodNumber>;
        r: z.ZodOptional<z.ZodString>;
        s: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
        v?: number | undefined;
        r?: string | undefined;
        s?: string | undefined;
    }, {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
        v?: number | undefined;
        r?: string | undefined;
        s?: string | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    authorization: {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
        v?: number | undefined;
        r?: string | undefined;
        s?: string | undefined;
    };
}, {
    authorization: {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
        v?: number | undefined;
        r?: string | undefined;
        s?: string | undefined;
    };
}>;
export type ExactEVMPayload = z.infer<typeof ExactEVMPayloadSchema>;
export declare const ExactPermitEVMPayloadSchema: z.ZodObject<{
    permit: z.ZodObject<{
        owner: z.ZodString;
        spender: z.ZodString;
        value: z.ZodString;
        deadline: z.ZodString;
        v: z.ZodNumber;
        r: z.ZodString;
        s: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        value: string;
        v: number;
        r: string;
        s: string;
        owner: string;
        spender: string;
        deadline: string;
    }, {
        value: string;
        v: number;
        r: string;
        s: string;
        owner: string;
        spender: string;
        deadline: string;
    }>;
    authorization: z.ZodOptional<z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
        value: z.ZodString;
        validAfter: z.ZodString;
        validBefore: z.ZodString;
        nonce: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
    }, {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
    }>>;
}, "strip", z.ZodTypeAny, {
    permit: {
        value: string;
        v: number;
        r: string;
        s: string;
        owner: string;
        spender: string;
        deadline: string;
    };
    authorization?: {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
    } | undefined;
}, {
    permit: {
        value: string;
        v: number;
        r: string;
        s: string;
        owner: string;
        spender: string;
        deadline: string;
    };
    authorization?: {
        value: string;
        from: string;
        to: string;
        nonce: string;
        validAfter: string;
        validBefore: string;
    } | undefined;
}>;
export type ExactPermitEVMPayload = z.infer<typeof ExactPermitEVMPayloadSchema>;
export declare const ExactSVMPayloadSchema: z.ZodObject<{
    transaction: z.ZodAny;
}, "strip", z.ZodTypeAny, {
    transaction?: any;
}, {
    transaction?: any;
}>;
export type ExactSVMPayload = z.infer<typeof ExactSVMPayloadSchema>;
export declare const BatchPaymentPayloadSchema: z.ZodObject<{
    payments: z.ZodArray<z.ZodAny, "many">;
    options: z.ZodOptional<z.ZodObject<{
        sequential: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        maxFailures: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        sequential: boolean;
        maxFailures: number;
    }, {
        sequential?: boolean | undefined;
        maxFailures?: number | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    payments: any[];
    options?: {
        sequential: boolean;
        maxFailures: number;
    } | undefined;
}, {
    payments: any[];
    options?: {
        sequential?: boolean | undefined;
        maxFailures?: number | undefined;
    } | undefined;
}>;
export type BatchPaymentPayload = z.infer<typeof BatchPaymentPayloadSchema>;
export declare const BatchSettleResultSchema: z.ZodObject<{
    overallSuccess: z.ZodBoolean;
    results: z.ZodArray<z.ZodAny, "many">;
    successfulPayments: z.ZodNumber;
    failedPayments: z.ZodNumber;
    totalGasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    timestamp: z.ZodOptional<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    overallSuccess: boolean;
    results: any[];
    successfulPayments: number;
    failedPayments: number;
    timestamp?: Date | undefined;
    totalGasUsed?: string | number | undefined;
}, {
    overallSuccess: boolean;
    results: any[];
    successfulPayments: number;
    failedPayments: number;
    timestamp?: Date | undefined;
    totalGasUsed?: string | number | undefined;
}>;
export type BatchSettleResult = z.infer<typeof BatchSettleResultSchema>;
export type PaymentSchemeFactory = (config?: Record<string, any>) => PaymentSchemeHandler;
export declare class PaymentSchemeBuilder {
    private scheme;
    private supportedChainTypes;
    private supportedNetworks;
    private supportedTokenStandards;
    private capabilities;
    constructor(scheme: string);
    supportsChains(...chainTypes: string[]): this;
    supportsNetworks(...networks: string[]): this;
    supportsTokens(...standards: string[]): this;
    withCapabilities(...capabilities: PaymentSchemeCapability[]): this;
    build(handlers: Pick<PaymentSchemeHandler, 'verify' | 'settle' | 'estimateCost'> & Partial<PaymentSchemeHandler>): PaymentSchemeHandler;
}
export declare const SchemeSchemas: {
    readonly VerifyResult: z.ZodObject<{
        isValid: z.ZodBoolean;
        invalidReason: z.ZodOptional<z.ZodEnum<["insufficient_funds", "invalid_exact_evm_payload_authorization_valid_after", "invalid_exact_evm_payload_authorization_valid_before", "invalid_exact_evm_payload_authorization_value", "invalid_exact_evm_payload_signature", "invalid_exact_evm_payload_recipient_mismatch", "invalid_exact_permit_evm_payload_deadline", "invalid_exact_permit_evm_payload_signature", "invalid_exact_permit_evm_payload_amount", "invalid_exact_permit_evm_payload_nonce", "invalid_exact_permit_evm_router_contract", "invalid_exact_svm_payload_transaction", "invalid_exact_svm_payload_transaction_amount_mismatch", "invalid_exact_svm_payload_transaction_create_ata_instruction", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset", "invalid_exact_svm_payload_transaction_instructions", "invalid_exact_svm_payload_transaction_instructions_length", "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high", "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked", "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked", "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts", "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds", "invalid_exact_svm_payload_transaction_not_a_transfer_instruction", "invalid_exact_svm_payload_transaction_receiver_ata_not_found", "invalid_exact_svm_payload_transaction_sender_ata_not_found", "invalid_exact_svm_payload_transaction_simulation_failed", "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata", "invalid_network", "invalid_payload", "invalid_payment_requirements", "invalid_scheme", "invalid_payment", "network_unavailable", "chain_error", "timeout", "internal_error"]>>;
        payer: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        isValid: boolean;
        payer?: string | undefined;
        invalidReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
    }, {
        isValid: boolean;
        payer?: string | undefined;
        invalidReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
    }>;
    readonly SettleResult: z.ZodObject<{
        success: z.ZodBoolean;
        errorReason: z.ZodOptional<z.ZodEnum<["insufficient_funds", "invalid_exact_evm_payload_authorization_valid_after", "invalid_exact_evm_payload_authorization_valid_before", "invalid_exact_evm_payload_authorization_value", "invalid_exact_evm_payload_signature", "invalid_exact_evm_payload_recipient_mismatch", "invalid_exact_permit_evm_payload_deadline", "invalid_exact_permit_evm_payload_signature", "invalid_exact_permit_evm_payload_amount", "invalid_exact_permit_evm_payload_nonce", "invalid_exact_permit_evm_router_contract", "invalid_exact_svm_payload_transaction", "invalid_exact_svm_payload_transaction_amount_mismatch", "invalid_exact_svm_payload_transaction_create_ata_instruction", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee", "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset", "invalid_exact_svm_payload_transaction_instructions", "invalid_exact_svm_payload_transaction_instructions_length", "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction", "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high", "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked", "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked", "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts", "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds", "invalid_exact_svm_payload_transaction_not_a_transfer_instruction", "invalid_exact_svm_payload_transaction_receiver_ata_not_found", "invalid_exact_svm_payload_transaction_sender_ata_not_found", "invalid_exact_svm_payload_transaction_simulation_failed", "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata", "invalid_network", "invalid_payload", "invalid_payment_requirements", "invalid_scheme", "invalid_payment", "network_unavailable", "chain_error", "timeout", "internal_error"]>>;
        payer: z.ZodOptional<z.ZodString>;
        transaction: z.ZodString;
        network: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        network: string;
        success: boolean;
        transaction: string;
        payer?: string | undefined;
        errorReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
    }, {
        network: string;
        success: boolean;
        transaction: string;
        payer?: string | undefined;
        errorReason?: "insufficient_funds" | "invalid_exact_evm_payload_authorization_valid_after" | "invalid_exact_evm_payload_authorization_valid_before" | "invalid_exact_evm_payload_authorization_value" | "invalid_exact_evm_payload_signature" | "invalid_exact_evm_payload_recipient_mismatch" | "invalid_exact_permit_evm_payload_deadline" | "invalid_exact_permit_evm_payload_signature" | "invalid_exact_permit_evm_payload_amount" | "invalid_exact_permit_evm_payload_nonce" | "invalid_exact_svm_payload_transaction" | "invalid_exact_svm_payload_transaction_amount_mismatch" | "invalid_exact_svm_payload_transaction_create_ata_instruction" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee" | "invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset" | "invalid_exact_svm_payload_transaction_instructions" | "invalid_exact_svm_payload_transaction_instructions_length" | "invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction" | "invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high" | "invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked" | "invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked" | "invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts" | "invalid_exact_svm_payload_transaction_fee_payer_transferring_funds" | "invalid_exact_svm_payload_transaction_not_a_transfer_instruction" | "invalid_exact_svm_payload_transaction_receiver_ata_not_found" | "invalid_exact_svm_payload_transaction_sender_ata_not_found" | "invalid_exact_svm_payload_transaction_simulation_failed" | "invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata" | "invalid_network" | "invalid_payload" | "invalid_payment_requirements" | "invalid_scheme" | "invalid_payment" | "timeout" | "invalid_exact_permit_evm_router_contract" | "network_unavailable" | "chain_error" | "internal_error" | undefined;
    }>;
    readonly CostEstimate: z.ZodObject<{
        gasLimit: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        gasPrice: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        totalCost: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        currency: z.ZodString;
        details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        gasLimit: string | number;
        gasPrice: string | number;
        totalCost: string | number;
        currency: string;
        details?: Record<string, any> | undefined;
    }, {
        gasLimit: string | number;
        gasPrice: string | number;
        totalCost: string | number;
        currency: string;
        details?: Record<string, any> | undefined;
    }>;
    readonly SimulationResult: z.ZodObject<{
        success: z.ZodBoolean;
        gasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        error: z.ZodOptional<z.ZodString>;
        logs: z.ZodOptional<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodAny>, "many">>;
        returnValue: z.ZodOptional<z.ZodAny>;
    }, "strip", z.ZodTypeAny, {
        success: boolean;
        error?: string | undefined;
        gasUsed?: string | number | undefined;
        logs?: Record<string, any>[] | undefined;
        returnValue?: any;
    }, {
        success: boolean;
        error?: string | undefined;
        gasUsed?: string | number | undefined;
        logs?: Record<string, any>[] | undefined;
        returnValue?: any;
    }>;
    readonly ExactEVMPayload: z.ZodObject<{
        authorization: z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
            value: z.ZodString;
            validAfter: z.ZodString;
            validBefore: z.ZodString;
            nonce: z.ZodString;
            v: z.ZodOptional<z.ZodNumber>;
            r: z.ZodOptional<z.ZodString>;
            s: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
            v?: number | undefined;
            r?: string | undefined;
            s?: string | undefined;
        }, {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
            v?: number | undefined;
            r?: string | undefined;
            s?: string | undefined;
        }>;
    }, "strip", z.ZodTypeAny, {
        authorization: {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
            v?: number | undefined;
            r?: string | undefined;
            s?: string | undefined;
        };
    }, {
        authorization: {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
            v?: number | undefined;
            r?: string | undefined;
            s?: string | undefined;
        };
    }>;
    readonly ExactPermitEVMPayload: z.ZodObject<{
        permit: z.ZodObject<{
            owner: z.ZodString;
            spender: z.ZodString;
            value: z.ZodString;
            deadline: z.ZodString;
            v: z.ZodNumber;
            r: z.ZodString;
            s: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            v: number;
            r: string;
            s: string;
            owner: string;
            spender: string;
            deadline: string;
        }, {
            value: string;
            v: number;
            r: string;
            s: string;
            owner: string;
            spender: string;
            deadline: string;
        }>;
        authorization: z.ZodOptional<z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
            value: z.ZodString;
            validAfter: z.ZodString;
            validBefore: z.ZodString;
            nonce: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
        }, {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
        }>>;
    }, "strip", z.ZodTypeAny, {
        permit: {
            value: string;
            v: number;
            r: string;
            s: string;
            owner: string;
            spender: string;
            deadline: string;
        };
        authorization?: {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
        } | undefined;
    }, {
        permit: {
            value: string;
            v: number;
            r: string;
            s: string;
            owner: string;
            spender: string;
            deadline: string;
        };
        authorization?: {
            value: string;
            from: string;
            to: string;
            nonce: string;
            validAfter: string;
            validBefore: string;
        } | undefined;
    }>;
    readonly ExactSVMPayload: z.ZodObject<{
        transaction: z.ZodAny;
    }, "strip", z.ZodTypeAny, {
        transaction?: any;
    }, {
        transaction?: any;
    }>;
    readonly BatchPaymentPayload: z.ZodObject<{
        payments: z.ZodArray<z.ZodAny, "many">;
        options: z.ZodOptional<z.ZodObject<{
            sequential: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
            maxFailures: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        }, "strip", z.ZodTypeAny, {
            sequential: boolean;
            maxFailures: number;
        }, {
            sequential?: boolean | undefined;
            maxFailures?: number | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        payments: any[];
        options?: {
            sequential: boolean;
            maxFailures: number;
        } | undefined;
    }, {
        payments: any[];
        options?: {
            sequential?: boolean | undefined;
            maxFailures?: number | undefined;
        } | undefined;
    }>;
    readonly BatchSettleResult: z.ZodObject<{
        overallSuccess: z.ZodBoolean;
        results: z.ZodArray<z.ZodAny, "many">;
        successfulPayments: z.ZodNumber;
        failedPayments: z.ZodNumber;
        totalGasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        timestamp: z.ZodOptional<z.ZodDate>;
    }, "strip", z.ZodTypeAny, {
        overallSuccess: boolean;
        results: any[];
        successfulPayments: number;
        failedPayments: number;
        timestamp?: Date | undefined;
        totalGasUsed?: string | number | undefined;
    }, {
        overallSuccess: boolean;
        results: any[];
        successfulPayments: number;
        failedPayments: number;
        timestamp?: Date | undefined;
        totalGasUsed?: string | number | undefined;
    }>;
};
//# sourceMappingURL=schemes.d.ts.map