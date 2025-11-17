import { PaymentSchemeRegistry as IPaymentSchemeRegistry, PaymentSchemeHandler, PaymentRequirements, TokenStandard } from '@finai/core';
export declare class PaymentSchemeRegistry implements IPaymentSchemeRegistry {
    private handlers;
    constructor();
    registerScheme(handler: PaymentSchemeHandler): void;
    registerScheme(scheme: string, handler: PaymentSchemeHandler): void;
    getSchemeHandler(scheme: string): PaymentSchemeHandler | undefined;
    getAllSchemes(): PaymentSchemeHandler[];
    getAllSchemes(returnNames?: boolean): string[] | PaymentSchemeHandler[];
    findSuitableSchemes(requirements: PaymentRequirements, chainType: string, tokenStandard: TokenStandard): PaymentSchemeHandler[];
    isSchemeSupported(scheme: string, network: string, tokenStandard: TokenStandard): boolean;
    supportsNetwork(scheme: string, network: string): boolean;
    getSupportedSchemes(network: string, tokenStandard: TokenStandard): string[];
    getSchemesWithCapabilities(capabilities: string[]): PaymentSchemeHandler[];
    removeScheme(scheme: string): void;
    clearSchemes(): void;
    getStatistics(): {
        totalSchemes: number;
        schemesByChainType: Record<string, number>;
        schemesByTokenStandard: Record<string, number>;
        capabilities: Record<string, number>;
    };
    private registerDefaultSchemes;
}
//# sourceMappingURL=registry.d.ts.map