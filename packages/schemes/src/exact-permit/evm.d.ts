import { PaymentSchemeHandler, VerifyResult, SettleResult, CostEstimate, PaymentRequirements, PaymentSchemeCapability, PaymentPayload } from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
export declare class ExactPermitEVMScheme implements PaymentSchemeHandler {
    readonly scheme = "exact-permit";
    readonly supportedChainTypes: string[];
    readonly supportedNetworks: string[];
    readonly supportedTokenStandards: string[];
    readonly capabilities: PaymentSchemeCapability[];
    createPayload(requirements: PaymentRequirements, signer: Signer, options?: any): Promise<PaymentPayload>;
    private signPermit;
    private splitSignature;
    private generateNonce;
    private getChainId;
    verify(payload: any, requirements: PaymentRequirements, client: ChainClient, signer?: Signer): Promise<VerifyResult>;
    settle(payload: any, requirements: PaymentRequirements, client: ChainClient, signer: Signer): Promise<SettleResult>;
    estimateCost(payload: any, requirements: PaymentRequirements, client: ChainClient): Promise<CostEstimate>;
    validateRequirements(requirements: PaymentRequirements): Promise<VerifyResult>;
}
//# sourceMappingURL=evm.d.ts.map