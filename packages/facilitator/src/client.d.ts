import { PaymentPayload, PaymentRequirements, ApiResponse } from '@finai/core';
export interface FacilitatorClientConfig {
    baseUrl: string;
    timeout?: number;
    apiKey?: string;
    headers?: Record<string, string>;
}
export interface VerifyResponse {
    isValid: boolean;
    payer?: string;
    invalidReason?: string;
}
export interface SettleResponse {
    success: boolean;
    transaction: string;
    network: string;
    payer: string;
    errorReason?: string;
}
export interface SupportedKindsResponse {
    kinds: Array<{
        x402Version: number;
        scheme: string;
        network: string;
    }>;
}
export declare class FacilitatorClient {
    private config;
    constructor(config: FacilitatorClientConfig);
    verifyPayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<ApiResponse<VerifyResponse>>;
    settlePayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<ApiResponse<SettleResponse>>;
    getSupportedKinds(): Promise<ApiResponse<SupportedKindsResponse>>;
    healthCheck(): Promise<boolean>;
    private makeRequest;
    updateConfig(config: Partial<FacilitatorClientConfig>): void;
    getConfig(): FacilitatorClientConfig;
}
//# sourceMappingURL=client.d.ts.map