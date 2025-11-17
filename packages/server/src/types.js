import { z } from 'zod';
export const PaymentMiddlewareConfigSchema = z.object({
    facilitatorUrl: z.string().url().optional(),
    localMode: z.boolean().default(false),
    supportedNetworks: z.array(z.string()).default([]),
    paymentTimeout: z.number().int().positive().default(300),
    cache: z.object({
        enabled: z.boolean().default(true),
        ttl: z.number().int().positive().default(300),
        maxSize: z.number().int().positive().default(1000),
    }).optional(),
    rateLimit: z.object({
        enabled: z.boolean().default(true),
        windowMs: z.number().int().positive().default(900000),
        maxRequests: z.number().int().positive().default(100),
    }).optional(),
    errorHandling: z.object({
        includeStackTrace: z.boolean().default(false),
        logErrors: z.boolean().default(true),
    }).optional(),
});
export const RoutePaymentConfigSchema = z.object({
    networks: z.array(z.string()).optional(),
    asset: z.string(),
    amount: z.string().or(z.number()).transform((val) => typeof val === 'number' ? val.toString() : val),
    recipient: z.string(),
    description: z.string(),
    mimeType: z.string().default('application/json'),
    outputSchema: z.record(z.any()).optional(),
    customRequirements: z.record(z.any()).optional(),
    dynamicPricing: z.function().optional(),
});
export const PaymentContextSchema = z.object({
    requestId: z.string(),
    clientIp: z.string(),
    userAgent: z.string().optional(),
    timestamp: z.date(),
    method: z.string(),
    path: z.string(),
    headers: z.record(z.string()),
    paymentPayload: PaymentPayload.optional(),
    paymentRequirements: PaymentRequirements.optional(),
    verificationResult: z.any().optional(),
    settlementResult: z.any().optional(),
    metadata: z.record(z.any()).optional(),
});
export const CacheEntrySchema = z.object({
    key: z.string(),
    value: z.any(),
    expiresAt: z.date(),
    createdAt: z.date(),
});
export const PaymentRequiredResponseSchema = z.object({
    x402Version: z.number(),
    accepts: z.array(z.any()),
    error: z.string().optional(),
});
export const PaymentErrorResponseSchema = z.object({
    error: z.string(),
    code: z.string(),
    details: z.any().optional(),
    timestamp: z.string(),
});
export const ServerSchemas = {
    PaymentMiddlewareConfig: PaymentMiddlewareConfigSchema,
    RoutePaymentConfig: RoutePaymentConfigSchema,
    PaymentContext: PaymentContextSchema,
    CacheEntry: CacheEntrySchema,
    PaymentRequiredResponse: PaymentRequiredResponseSchema,
    PaymentErrorResponse: PaymentErrorResponseSchema,
};
//# sourceMappingURL=types.js.map