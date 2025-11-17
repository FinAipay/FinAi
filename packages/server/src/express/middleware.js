import { PaymentMiddleware } from '../middleware';
import { generateRequestId } from '../utils';
import { FinAIError } from '@finai/core';
export class ExpressPaymentMiddleware extends PaymentMiddleware {
    constructor(config, facilitatorClient, cache, rateLimitStore) {
        super(config, facilitatorClient, cache, rateLimitStore);
    }
    createMiddleware(routeConfig) {
        return async (req, res, next) => {
            try {
                const context = {
                    requestId: generateRequestId(),
                    clientIp: this.getClientIp(req),
                    userAgent: req.headers['user-agent'],
                    timestamp: new Date(),
                    method: req.method,
                    path: req.path,
                    headers: this.normalizeHeaders(req.headers),
                    metadata: {
                        query: req.query,
                        params: req.params,
                    },
                };
                const handler = this.createPaymentHandler(routeConfig);
                const result = await handler(context, async () => {
                    return new Promise((resolve, reject) => {
                        const originalJson = res.json;
                        const originalSend = res.send;
                        res.json = (body) => {
                            resolve({ body, headers: res.getHeaders() });
                            return res;
                        };
                        res.send = (body) => {
                            resolve({ body, headers: res.getHeaders() });
                            return res;
                        };
                        next();
                    });
                });
                if (result) {
                    if (result.headers) {
                        Object.entries(result.headers).forEach(([key, value]) => {
                            res.setHeader(key, value);
                        });
                    }
                    res.json(result.body);
                }
            }
            catch (error) {
                this.handleExpressError(error, res);
            }
        };
    }
    paymentRoute(routeConfig) {
        return (handler) => {
            return async (req, res, next) => {
                try {
                    const context = {
                        requestId: generateRequestId(),
                        clientIp: this.getClientIp(req),
                        userAgent: req.headers['user-agent'],
                        timestamp: new Date(),
                        method: req.method,
                        path: req.path,
                        headers: this.normalizeHeaders(req.headers),
                        metadata: {
                            query: req.query,
                            params: req.params,
                        },
                    };
                    const paymentHandler = this.createPaymentHandler(routeConfig);
                    await paymentHandler(context, async () => {
                        return handler(req, res, next);
                    });
                }
                catch (error) {
                    this.handleExpressError(error, res);
                }
            };
        };
    }
    getClientIp(req) {
        return (req.headers['x-forwarded-for'] ||
            req.headers['x-real-ip'] ||
            req.connection.remoteAddress ||
            req.socket.remoteAddress ||
            'unknown').split(',')[0].trim();
    }
    normalizeHeaders(headers) {
        const normalized = {};
        for (const [key, value] of Object.entries(headers)) {
            if (Array.isArray(value)) {
                normalized[key.toLowerCase()] = value.join(', ');
            }
            else if (value !== undefined) {
                normalized[key.toLowerCase()] = String(value);
            }
        }
        return normalized;
    }
    handleExpressError(error, res) {
        if (error instanceof FinAIError) {
            if (error.code === 'PAYMENT_INSUFFICIENT_FUNDS' && error.responseData) {
                const responseData = error.responseData;
                res.status(402).json(responseData);
                return;
            }
            const errorResponse = {
                error: error.message,
                code: error.code,
                details: this.getConfig().errorHandling?.includeStackTrace ? error.stack : undefined,
                timestamp: new Date().toISOString(),
            };
            res.status(error.httpStatusCode || 500).json(errorResponse);
            return;
        }
        const errorResponse = {
            error: error instanceof Error ? error.message : 'Internal server error',
            code: 'INTERNAL_ERROR',
            details: this.getConfig().errorHandling?.includeStackTrace && error instanceof Error
                ? error.stack
                : undefined,
            timestamp: new Date().toISOString(),
        };
        res.status(500).json(errorResponse);
    }
}
export function createPaymentMiddleware(config, facilitatorClient, cache, rateLimitStore) {
    return new ExpressPaymentMiddleware(config, facilitatorClient, cache, rateLimitStore);
}
export function paymentRoute(middleware, config) {
    return middleware.paymentRoute(config);
}
//# sourceMappingURL=middleware.js.map