import { z } from 'zod';
import { PaymentRequirements, PaymentPayload, ApiResponse } from '@finai/core';
export declare const PaymentMiddlewareConfigSchema: z.ZodObject<{
    facilitatorUrl: z.ZodOptional<z.ZodString>;
    localMode: z.ZodDefault<z.ZodBoolean>;
    supportedNetworks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    paymentTimeout: z.ZodDefault<z.ZodNumber>;
    cache: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodDefault<z.ZodBoolean>;
        ttl: z.ZodDefault<z.ZodNumber>;
        maxSize: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        enabled: boolean;
        ttl: number;
        maxSize: number;
    }, {
        enabled?: boolean | undefined;
        ttl?: number | undefined;
        maxSize?: number | undefined;
    }>>;
    rateLimit: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodDefault<z.ZodBoolean>;
        windowMs: z.ZodDefault<z.ZodNumber>;
        maxRequests: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        enabled: boolean;
        windowMs: number;
        maxRequests: number;
    }, {
        enabled?: boolean | undefined;
        windowMs?: number | undefined;
        maxRequests?: number | undefined;
    }>>;
    errorHandling: z.ZodOptional<z.ZodObject<{
        includeStackTrace: z.ZodDefault<z.ZodBoolean>;
        logErrors: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        includeStackTrace: boolean;
        logErrors: boolean;
    }, {
        includeStackTrace?: boolean | undefined;
        logErrors?: boolean | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    supportedNetworks: string[];
    localMode: boolean;
    paymentTimeout: number;
    facilitatorUrl?: string | undefined;
    cache?: {
        enabled: boolean;
        ttl: number;
        maxSize: number;
    } | undefined;
    rateLimit?: {
        enabled: boolean;
        windowMs: number;
        maxRequests: number;
    } | undefined;
    errorHandling?: {
        includeStackTrace: boolean;
        logErrors: boolean;
    } | undefined;
}, {
    supportedNetworks?: string[] | undefined;
    facilitatorUrl?: string | undefined;
    localMode?: boolean | undefined;
    paymentTimeout?: number | undefined;
    cache?: {
        enabled?: boolean | undefined;
        ttl?: number | undefined;
        maxSize?: number | undefined;
    } | undefined;
    rateLimit?: {
        enabled?: boolean | undefined;
        windowMs?: number | undefined;
        maxRequests?: number | undefined;
    } | undefined;
    errorHandling?: {
        includeStackTrace?: boolean | undefined;
        logErrors?: boolean | undefined;
    } | undefined;
}>;
export type PaymentMiddlewareConfig = z.infer<typeof PaymentMiddlewareConfigSchema>;
export declare const RoutePaymentConfigSchema: z.ZodObject<{
    networks: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    asset: z.ZodString;
    amount: z.ZodEffects<z.ZodUnion<[z.ZodString, z.ZodNumber]>, string, string | number>;
    recipient: z.ZodString;
    description: z.ZodString;
    mimeType: z.ZodDefault<z.ZodString>;
    outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    customRequirements: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    dynamicPricing: z.ZodOptional<z.ZodFunction<z.ZodTuple<[], z.ZodUnknown>, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    description: string;
    asset: string;
    amount: string;
    recipient: string;
    mimeType: string;
    outputSchema?: Record<string, any> | undefined;
    networks?: string[] | undefined;
    customRequirements?: Record<string, any> | undefined;
    dynamicPricing?: ((...args: unknown[]) => unknown) | undefined;
}, {
    description: string;
    asset: string;
    amount: string | number;
    recipient: string;
    outputSchema?: Record<string, any> | undefined;
    networks?: string[] | undefined;
    mimeType?: string | undefined;
    customRequirements?: Record<string, any> | undefined;
    dynamicPricing?: ((...args: unknown[]) => unknown) | undefined;
}>;
export type RoutePaymentConfig = z.infer<typeof RoutePaymentConfigSchema>;
export declare const PaymentContextSchema: z.ZodObject<{
    requestId: z.ZodString;
    clientIp: z.ZodString;
    userAgent: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodDate;
    method: z.ZodString;
    path: z.ZodString;
    headers: z.ZodRecord<z.ZodString, z.ZodString>;
    paymentPayload: any;
    paymentRequirements: any;
    verificationResult: z.ZodOptional<z.ZodAny>;
    settlementResult: z.ZodOptional<z.ZodAny>;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
}, "strip", z.ZodTypeAny, {
    [x: string]: any;
    requestId?: unknown;
    clientIp?: unknown;
    userAgent?: unknown;
    timestamp?: unknown;
    method?: unknown;
    path?: unknown;
    headers?: unknown;
    paymentPayload?: unknown;
    paymentRequirements?: unknown;
    verificationResult?: unknown;
    settlementResult?: unknown;
    metadata?: unknown;
}, {
    [x: string]: any;
    requestId?: unknown;
    clientIp?: unknown;
    userAgent?: unknown;
    timestamp?: unknown;
    method?: unknown;
    path?: unknown;
    headers?: unknown;
    paymentPayload?: unknown;
    paymentRequirements?: unknown;
    verificationResult?: unknown;
    settlementResult?: unknown;
    metadata?: unknown;
}>;
export type PaymentContext = z.infer<typeof PaymentContextSchema>;
export declare const CacheEntrySchema: z.ZodObject<{
    key: z.ZodString;
    value: z.ZodAny;
    expiresAt: z.ZodDate;
    createdAt: z.ZodDate;
}, "strip", z.ZodTypeAny, {
    key: string;
    expiresAt: Date;
    createdAt: Date;
    value?: any;
}, {
    key: string;
    expiresAt: Date;
    createdAt: Date;
    value?: any;
}>;
export type CacheEntry = z.infer<typeof CacheEntrySchema>;
export interface PaymentCache {
    get(key: string): Promise<any | undefined>;
    set(key: string, value: any, ttl?: number): Promise<void>;
    delete(key: string): Promise<boolean>;
    clear(): Promise<void>;
    getStats(): {
        size: number;
        hits: number;
        misses: number;
        hitRate: number;
    };
    cachePaymentResult(payload: any, requirements: any, result: any, isSuccessful: boolean): Promise<void>;
    getPaymentResult(payload: any, requirements: any): Promise<any | undefined>;
}
export interface FacilitatorClient {
    verifyPayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<ApiResponse<any>>;
    settlePayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<ApiResponse<any>>;
    getSupportedKinds(): Promise<ApiResponse<any>>;
    healthCheck(): Promise<boolean>;
}
export type PaymentHandler = (context: PaymentContext, next: () => Promise<any>) => Promise<any>;
export type PaymentRequirementGenerator = (context: PaymentContext, config: RoutePaymentConfig) => Promise<PaymentRequirements>;
export interface RateLimitStore {
    increment(key: string): Promise<{
        count: number;
        resetTime: Date;
    }>;
    reset(key: string): Promise<void>;
    isLimited(key: string, maxRequests: number, windowMs: number): Promise<boolean>;
}
export declare const PaymentRequiredResponseSchema: z.ZodObject<{
    x402Version: z.ZodNumber;
    accepts: z.ZodArray<z.ZodAny, "many">;
    error: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    x402Version: number;
    accepts: any[];
    error?: string | undefined;
}, {
    x402Version: number;
    accepts: any[];
    error?: string | undefined;
}>;
export type PaymentRequiredResponse = z.infer<typeof PaymentRequiredResponseSchema>;
export declare const PaymentErrorResponseSchema: z.ZodObject<{
    error: z.ZodString;
    code: z.ZodString;
    details: z.ZodOptional<z.ZodAny>;
    timestamp: z.ZodString;
}, "strip", z.ZodTypeAny, {
    code: string;
    error: string;
    timestamp: string;
    details?: any;
}, {
    code: string;
    error: string;
    timestamp: string;
    details?: any;
}>;
export type PaymentErrorResponse = z.infer<typeof PaymentErrorResponseSchema>;
export declare const ServerSchemas: {
    readonly PaymentMiddlewareConfig: z.ZodObject<{
        facilitatorUrl: z.ZodOptional<z.ZodString>;
        localMode: z.ZodDefault<z.ZodBoolean>;
        supportedNetworks: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        paymentTimeout: z.ZodDefault<z.ZodNumber>;
        cache: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            ttl: z.ZodDefault<z.ZodNumber>;
            maxSize: z.ZodDefault<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            enabled: boolean;
            ttl: number;
            maxSize: number;
        }, {
            enabled?: boolean | undefined;
            ttl?: number | undefined;
            maxSize?: number | undefined;
        }>>;
        rateLimit: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            windowMs: z.ZodDefault<z.ZodNumber>;
            maxRequests: z.ZodDefault<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            enabled: boolean;
            windowMs: number;
            maxRequests: number;
        }, {
            enabled?: boolean | undefined;
            windowMs?: number | undefined;
            maxRequests?: number | undefined;
        }>>;
        errorHandling: z.ZodOptional<z.ZodObject<{
            includeStackTrace: z.ZodDefault<z.ZodBoolean>;
            logErrors: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            includeStackTrace: boolean;
            logErrors: boolean;
        }, {
            includeStackTrace?: boolean | undefined;
            logErrors?: boolean | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        supportedNetworks: string[];
        localMode: boolean;
        paymentTimeout: number;
        facilitatorUrl?: string | undefined;
        cache?: {
            enabled: boolean;
            ttl: number;
            maxSize: number;
        } | undefined;
        rateLimit?: {
            enabled: boolean;
            windowMs: number;
            maxRequests: number;
        } | undefined;
        errorHandling?: {
            includeStackTrace: boolean;
            logErrors: boolean;
        } | undefined;
    }, {
        supportedNetworks?: string[] | undefined;
        facilitatorUrl?: string | undefined;
        localMode?: boolean | undefined;
        paymentTimeout?: number | undefined;
        cache?: {
            enabled?: boolean | undefined;
            ttl?: number | undefined;
            maxSize?: number | undefined;
        } | undefined;
        rateLimit?: {
            enabled?: boolean | undefined;
            windowMs?: number | undefined;
            maxRequests?: number | undefined;
        } | undefined;
        errorHandling?: {
            includeStackTrace?: boolean | undefined;
            logErrors?: boolean | undefined;
        } | undefined;
    }>;
    readonly RoutePaymentConfig: z.ZodObject<{
        networks: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        asset: z.ZodString;
        amount: z.ZodEffects<z.ZodUnion<[z.ZodString, z.ZodNumber]>, string, string | number>;
        recipient: z.ZodString;
        description: z.ZodString;
        mimeType: z.ZodDefault<z.ZodString>;
        outputSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        customRequirements: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        dynamicPricing: z.ZodOptional<z.ZodFunction<z.ZodTuple<[], z.ZodUnknown>, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        description: string;
        asset: string;
        amount: string;
        recipient: string;
        mimeType: string;
        outputSchema?: Record<string, any> | undefined;
        networks?: string[] | undefined;
        customRequirements?: Record<string, any> | undefined;
        dynamicPricing?: ((...args: unknown[]) => unknown) | undefined;
    }, {
        description: string;
        asset: string;
        amount: string | number;
        recipient: string;
        outputSchema?: Record<string, any> | undefined;
        networks?: string[] | undefined;
        mimeType?: string | undefined;
        customRequirements?: Record<string, any> | undefined;
        dynamicPricing?: ((...args: unknown[]) => unknown) | undefined;
    }>;
    readonly PaymentContext: z.ZodObject<{
        requestId: z.ZodString;
        clientIp: z.ZodString;
        userAgent: z.ZodOptional<z.ZodString>;
        timestamp: z.ZodDate;
        method: z.ZodString;
        path: z.ZodString;
        headers: z.ZodRecord<z.ZodString, z.ZodString>;
        paymentPayload: any;
        paymentRequirements: any;
        verificationResult: z.ZodOptional<z.ZodAny>;
        settlementResult: z.ZodOptional<z.ZodAny>;
        metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        [x: string]: any;
        requestId?: unknown;
        clientIp?: unknown;
        userAgent?: unknown;
        timestamp?: unknown;
        method?: unknown;
        path?: unknown;
        headers?: unknown;
        paymentPayload?: unknown;
        paymentRequirements?: unknown;
        verificationResult?: unknown;
        settlementResult?: unknown;
        metadata?: unknown;
    }, {
        [x: string]: any;
        requestId?: unknown;
        clientIp?: unknown;
        userAgent?: unknown;
        timestamp?: unknown;
        method?: unknown;
        path?: unknown;
        headers?: unknown;
        paymentPayload?: unknown;
        paymentRequirements?: unknown;
        verificationResult?: unknown;
        settlementResult?: unknown;
        metadata?: unknown;
    }>;
    readonly CacheEntry: z.ZodObject<{
        key: z.ZodString;
        value: z.ZodAny;
        expiresAt: z.ZodDate;
        createdAt: z.ZodDate;
    }, "strip", z.ZodTypeAny, {
        key: string;
        expiresAt: Date;
        createdAt: Date;
        value?: any;
    }, {
        key: string;
        expiresAt: Date;
        createdAt: Date;
        value?: any;
    }>;
    readonly PaymentRequiredResponse: z.ZodObject<{
        x402Version: z.ZodNumber;
        accepts: z.ZodArray<z.ZodAny, "many">;
        error: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        x402Version: number;
        accepts: any[];
        error?: string | undefined;
    }, {
        x402Version: number;
        accepts: any[];
        error?: string | undefined;
    }>;
    readonly PaymentErrorResponse: z.ZodObject<{
        error: z.ZodString;
        code: z.ZodString;
        details: z.ZodOptional<z.ZodAny>;
        timestamp: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        code: string;
        error: string;
        timestamp: string;
        details?: any;
    }, {
        code: string;
        error: string;
        timestamp: string;
        details?: any;
    }>;
};
//# sourceMappingURL=types.d.ts.map