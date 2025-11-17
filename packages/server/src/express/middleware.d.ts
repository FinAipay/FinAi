import { Request, Response, NextFunction } from 'express';
import { PaymentMiddleware } from '../middleware';
import { PaymentMiddlewareConfig, PaymentContext, RoutePaymentConfig, PaymentRequiredResponse, PaymentErrorResponse, PaymentCache, RateLimitStore } from '../types';
import { FacilitatorClient } from '@finai/facilitator';
export declare class ExpressPaymentMiddleware extends PaymentMiddleware {
    constructor(config: PaymentMiddlewareConfig, facilitatorClient?: FacilitatorClient, cache?: PaymentCache, rateLimitStore?: RateLimitStore, defaultRouteConfig?: RoutePaymentConfig);
    createMiddleware(routeConfig?: RoutePaymentConfig): (req: Request, res: Response, next: NextFunction) => Promise<void>;
    paymentRoute(routeConfig: RoutePaymentConfig): (handler: (req: Request, res: Response, next?: NextFunction) => any) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
    createRouteMiddleware(config: {
        routes: Record<string, {
            price: string | {
                amount: string;
                asset: {
                    address: string;
                    decimals: number;
                    eip712?: {
                        name: string;
                        version: string;
                    };
                };
            };
            network: string;
            config?: {
                description?: string;
                mimeType?: string;
                maxTimeoutSeconds?: number;
            };
        }>;
        payTo: string;
    }): (req: Request, res: Response, next: NextFunction) => Promise<void>;
    protectRoute(routeConfig?: RoutePaymentConfig): (req: Request, res: Response, next: NextFunction) => Promise<void>;
    private getClientIp;
    private normalizeHeaders;
    private handleExpressError;
    private compileRoutePatterns;
    private findMatchingRoute;
    private processPrice;
    private getDefaultTokenAddress;
    private getDefaultEIP712;
}
export declare function createPaymentMiddleware(config: PaymentMiddlewareConfig, facilitatorClient?: FacilitatorClient, cache?: PaymentCache, rateLimitStore?: RateLimitStore): ExpressPaymentMiddleware;
export declare function createSimplePaymentMiddleware(defaultRouteConfig?: RoutePaymentConfig): ExpressPaymentMiddleware;
export declare function paymentRoute(middleware: ExpressPaymentMiddleware, config: RoutePaymentConfig): (handler: (req: Request, res: Response, next?: NextFunction) => any) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=middleware.d.ts.map