import { PaymentSchemeHandler, VerifyResult, SettleResult, CostEstimate, PaymentRequirements, PaymentSchemeCapability, PaymentPayload } from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
export declare class ExactEVMScheme implements PaymentSchemeHandler {
    readonly scheme = "exact";
    readonly supportedChainTypes: string[];
    readonly supportedNetworks: string[];
    readonly supportedTokenStandards: string[];
    readonly capabilities: PaymentSchemeCapability[];
    createPayload(requirements: PaymentRequirements, signer: Signer, options?: any): Promise<PaymentPayload>;
    private generateNonce;
    private signAuthorization;
    private getChainId;
    verify(payload: any, requirements: PaymentRequirements, client: ChainClient, _signer?: Signer): Promise<VerifyResult>;
    settle(payload: any, requirements: PaymentRequirements, client: ChainClient, _signer?: Signer): Promise<SettleResult>;
    estimateCost(payload: any, requirements: PaymentRequirements, client: ChainClient): Promise<CostEstimate>;
    validateRequirements(requirements: PaymentRequirements): Promise<VerifyResult>;
}
//# sourceMappingURL=evm.d.ts.map