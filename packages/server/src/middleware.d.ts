import { PaymentMiddlewareConfig, RoutePaymentConfig, FacilitatorClient, RateLimitStore, PaymentHandler, PaymentRequirementGenerator } from './types';
import { PaymentCache as CacheImpl } from './cache';
export declare class PaymentMiddleware {
    private config;
    private facilitatorClient?;
    private cache?;
    private rateLimitStore?;
    private handlers;
    constructor(config: PaymentMiddlewareConfig, facilitatorClient?: FacilitatorClient, cache?: CacheImpl, rateLimitStore?: RateLimitStore);
    use(handler: PaymentHandler): void;
    createPaymentHandler(routeConfig: RoutePaymentConfig, requirementGenerator?: PaymentRequirementGenerator): PaymentHandler;
    private generateRequirements;
    private parsePaymentPayload;
    private validatePaymentPayload;
    private verifyPayment;
    private settlePayment;
    private checkRateLimit;
    private createPaymentRequiredError;
    private createSettlementHeader;
    updateConfig(config: Partial<PaymentMiddlewareConfig>): void;
    getConfig(): PaymentMiddlewareConfig;
}
//# sourceMappingURL=middleware.d.ts.map