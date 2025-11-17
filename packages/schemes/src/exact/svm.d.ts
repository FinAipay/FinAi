import { PaymentSchemeHandler, VerifyResult, SettleResult, CostEstimate, PaymentRequirements, PaymentSchemeCapability, PaymentPayload } from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
export interface ExactSVMPayload {
    transaction: string;
}
export interface SVMCreatePaymentOptions {
    feePayer?: string;
}
export declare class ExactSVMScheme implements PaymentSchemeHandler {
    readonly scheme = "exact";
    readonly supportedChainTypes: string[];
    readonly supportedNetworks: string[];
    readonly supportedTokenStandards: string[];
    readonly capabilities: PaymentSchemeCapability[];
    createPayload(requirements: PaymentRequirements, signer: Signer, options?: SVMCreatePaymentOptions): Promise<PaymentPayload>;
    private findAssociatedTokenAddress;
    verify(payload: any, requirements: PaymentRequirements, client: ChainClient, _signer?: Signer): Promise<VerifyResult>;
    private extractLamportsFromSOLTransfer;
    private extractRecipientFromSOLTransfer;
    settle(payload: any, requirements: PaymentRequirements, client: ChainClient, facilitatorSigner?: Signer): Promise<SettleResult>;
    private extractPayerFromTransaction;
    estimateCost(payload: any, requirements: PaymentRequirements, client: ChainClient): Promise<CostEstimate>;
    validateRequirements(requirements: PaymentRequirements): Promise<VerifyResult>;
}
//# sourceMappingURL=svm.d.ts.map