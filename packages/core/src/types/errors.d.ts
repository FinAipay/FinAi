import { z } from 'zod';
export declare const ERROR_CATEGORIES: {
    readonly SYSTEM: "SYSTEM";
    readonly BUSINESS: "BUSINESS";
    readonly CHAIN: "CHAIN";
    readonly NETWORK: "NETWORK";
    readonly THIRD_PARTY: "THIRD_PARTY";
};
export type ErrorCategory = typeof ERROR_CATEGORIES[keyof typeof ERROR_CATEGORIES];
export declare const ERROR_CODES: {
    readonly CONFIG_INVALID: "CONFIG_INVALID";
    readonly CONFIG_MISSING: "CONFIG_MISSING";
    readonly INITIALIZATION_FAILED: "INITIALIZATION_FAILED";
    readonly VALIDATION_FAILED: "VALIDATION_FAILED";
    readonly SERIALIZATION_FAILED: "SERIALIZATION_FAILED";
    readonly DESERIALIZATION_FAILED: "DESERIALIZATION_FAILED";
    readonly ENCRYPTION_FAILED: "ENCRYPTION_FAILED";
    readonly DECRYPTION_FAILED: "DECRYPTION_FAILED";
    readonly UNEXPECTED_ERROR: "UNEXPECTED_ERROR";
    readonly NOT_IMPLEMENTED: "NOT_IMPLEMENTED";
    readonly TIMEOUT: "TIMEOUT";
    readonly PAYMENT_INSUFFICIENT_FUNDS: "PAYMENT_INSUFFICIENT_FUNDS";
    readonly PAYMENT_EXPIRED: "PAYMENT_EXPIRED";
    readonly PAYMENT_ALREADY_PROCESSED: "PAYMENT_ALREADY_PROCESSED";
    readonly PAYMENT_INVALID_AMOUNT: "PAYMENT_INVALID_AMOUNT";
    readonly PAYMENT_INVALID_RECIPIENT: "PAYMENT_INVALID_RECIPIENT";
    readonly PAYMENT_INVALID_ASSET: "PAYMENT_INVALID_ASSET";
    readonly AUTHORIZATION_DENIED: "AUTHORIZATION_DENIED";
    readonly PERMISSION_DENIED: "PERMISSION_DENIED";
    readonly RESOURCE_NOT_FOUND: "RESOURCE_NOT_FOUND";
    readonly RESOURCE_UNAVAILABLE: "RESOURCE_UNAVAILABLE";
    readonly RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED";
    readonly CHAIN_CONNECTION_FAILED: "CHAIN_CONNECTION_FAILED";
    readonly CHAIN_TRANSACTION_FAILED: "CHAIN_TRANSACTION_FAILED";
    readonly CHAIN_TRANSACTION_REVERTED: "CHAIN_TRANSACTION_REVERTED";
    readonly CHAIN_INSUFFICIENT_BALANCE: "CHAIN_INSUFFICIENT_BALANCE";
    readonly CHAIN_INVALID_ADDRESS: "CHAIN_INVALID_ADDRESS";
    readonly CHAIN_INVALID_SIGNATURE: "CHAIN_INVALID_SIGNATURE";
    readonly CHAIN_NONCE_TOO_LOW: "CHAIN_NONCE_TOO_LOW";
    readonly CHAIN_GAS_TOO_LOW: "CHAIN_GAS_TOO_LOW";
    readonly CHAIN_GAS_PRICE_TOO_LOW: "CHAIN_GAS_PRICE_TOO_LOW";
    readonly CHAIN_BLOCK_NOT_FOUND: "CHAIN_BLOCK_NOT_FOUND";
    readonly CHAIN_TRANSACTION_NOT_FOUND: "CHAIN_TRANSACTION_NOT_FOUND";
    readonly CHAIN_UNSUPPORTED_OPERATION: "CHAIN_UNSUPPORTED_OPERATION";
    readonly NETWORK_UNAVAILABLE: "NETWORK_UNAVAILABLE";
    readonly NETWORK_TIMEOUT: "NETWORK_TIMEOUT";
    readonly RPC_REQUEST_FAILED: "RPC_REQUEST_FAILED";
    readonly RPC_INVALID_RESPONSE: "RPC_INVALID_RESPONSE";
    readonly RPC_RATE_LIMITED: "RPC_RATE_LIMITED";
    readonly RPC_METHOD_NOT_FOUND: "RPC_METHOD_NOT_FOUND";
    readonly THIRD_PARTY_SERVICE_UNAVAILABLE: "THIRD_PARTY_SERVICE_UNAVAILABLE";
    readonly THIRD_PARTY_RATE_LIMITED: "THIRD_PARTY_RATE_LIMITED";
    readonly THIRD_PARTY_INVALID_RESPONSE: "THIRD_PARTY_INVALID_RESPONSE";
    readonly THIRD_PARTY_AUTHENTICATION_FAILED: "THIRD_PARTY_AUTHENTICATION_FAILED";
    readonly PROTOCOL_VERSION_MISMATCH: "PROTOCOL_VERSION_MISMATCH";
    readonly PROTOCOL_INVALID_PAYLOAD: "PROTOCOL_INVALID_PAYLOAD";
    readonly PROTOCOL_INVALID_REQUIREMENTS: "PROTOCOL_INVALID_REQUIREMENTS";
    readonly PROTOCOL_SCHEME_NOT_SUPPORTED: "PROTOCOL_SCHEME_NOT_SUPPORTED";
    readonly PROTOCOL_NETWORK_NOT_SUPPORTED: "PROTOCOL_NETWORK_NOT_SUPPORTED";
    readonly PROTOCOL_INVALID_SIGNATURE: "PROTOCOL_INVALID_SIGNATURE";
    readonly PROTOCOL_INVALID_AUTHORIZATION: "PROTOCOL_INVALID_AUTHORIZATION";
};
export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];
export declare const ErrorContextSchema: z.ZodObject<{
    requestId: z.ZodOptional<z.ZodString>;
    userId: z.ZodOptional<z.ZodString>;
    sessionId: z.ZodOptional<z.ZodString>;
    chainId: z.ZodOptional<z.ZodString>;
    networkId: z.ZodOptional<z.ZodString>;
    transactionHash: z.ZodOptional<z.ZodString>;
    blockNumber: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    paymentId: z.ZodOptional<z.ZodString>;
    scheme: z.ZodOptional<z.ZodString>;
    asset: z.ZodOptional<z.ZodString>;
    amount: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    timestamp: z.ZodDefault<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    timestamp: Date;
    scheme?: string | undefined;
    asset?: string | undefined;
    networkId?: string | undefined;
    chainId?: string | undefined;
    transactionHash?: string | undefined;
    blockNumber?: string | number | undefined;
    requestId?: string | undefined;
    userId?: string | undefined;
    sessionId?: string | undefined;
    paymentId?: string | undefined;
    amount?: string | number | undefined;
    metadata?: Record<string, any> | undefined;
}, {
    scheme?: string | undefined;
    asset?: string | undefined;
    networkId?: string | undefined;
    timestamp?: Date | undefined;
    chainId?: string | undefined;
    transactionHash?: string | undefined;
    blockNumber?: string | number | undefined;
    requestId?: string | undefined;
    userId?: string | undefined;
    sessionId?: string | undefined;
    paymentId?: string | undefined;
    amount?: string | number | undefined;
    metadata?: Record<string, any> | undefined;
}>;
export type ErrorContext = z.infer<typeof ErrorContextSchema>;
export declare class FinAIError extends Error {
    readonly code: ErrorCode;
    readonly category: ErrorCategory;
    readonly context: ErrorContext;
    readonly isOperational: boolean;
    readonly httpStatusCode?: number | undefined;
    readonly originalError?: Error | undefined;
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, isOperational?: boolean, httpStatusCode?: number, originalError?: Error);
    private getCategoryFromCode;
    toJSON(): Record<string, any>;
    toObject(): Record<string, any>;
}
export declare class SystemError extends FinAIError {
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, originalError?: Error);
}
export declare class ConfigurationError extends SystemError {
    constructor(message: string, field?: string, originalError?: Error);
}
export declare class ValidationError extends SystemError {
    constructor(message: string, field?: string, value?: any, originalError?: Error);
}
export declare class BusinessError extends FinAIError {
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, httpStatusCode?: number);
}
export declare class PaymentError extends BusinessError {
    readonly paymentId?: string | undefined;
    readonly amount?: string | number | undefined;
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, paymentId?: string | undefined, amount?: string | number | undefined);
}
export declare class AuthorizationError extends BusinessError {
    constructor(message: string, context?: Partial<ErrorContext>);
}
export declare class ChainError extends FinAIError {
    readonly chainId?: string | undefined;
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, chainId?: string | undefined, originalError?: Error);
}
export declare class NetworkError extends FinAIError {
    readonly url?: string | undefined;
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, url?: string | undefined, originalError?: Error);
}
export declare class ProtocolError extends FinAIError {
    readonly scheme?: string | undefined;
    readonly network?: string | undefined;
    constructor(code: ErrorCode, message: string, context?: Partial<ErrorContext>, scheme?: string | undefined, network?: string | undefined);
}
export type ErrorHandlerFunction = (error: FinAIError, context?: any) => Promise<any>;
export interface ErrorHandler {
    registerHandler(code: ErrorCode, handler: ErrorHandlerFunction): void;
    handle(error: FinAIError, context?: any): Promise<any>;
    getHandlers(): Map<ErrorCode, ErrorHandlerFunction>;
}
export declare const RetryOptionsSchema: z.ZodObject<{
    maxAttempts: z.ZodDefault<z.ZodNumber>;
    baseDelay: z.ZodDefault<z.ZodNumber>;
    maxDelay: z.ZodDefault<z.ZodNumber>;
    backoffFactor: z.ZodDefault<z.ZodNumber>;
    retryableErrors: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    maxAttempts: number;
    baseDelay: number;
    maxDelay: number;
    backoffFactor: number;
    retryableErrors: string[];
}, {
    maxAttempts?: number | undefined;
    baseDelay?: number | undefined;
    maxDelay?: number | undefined;
    backoffFactor?: number | undefined;
    retryableErrors?: string[] | undefined;
}>;
export type RetryOptions = z.infer<typeof RetryOptionsSchema>;
export declare const RetryResultSchema: z.ZodObject<{
    success: z.ZodBoolean;
    attempts: z.ZodNumber;
    totalDuration: z.ZodNumber;
    errors: z.ZodArray<z.ZodObject<{
        attempt: z.ZodNumber;
        error: z.ZodAny;
        timestamp: z.ZodDate;
    }, "strip", z.ZodTypeAny, {
        timestamp: Date;
        attempt: number;
        error?: any;
    }, {
        timestamp: Date;
        attempt: number;
        error?: any;
    }>, "many">;
    finalResult: z.ZodOptional<z.ZodAny>;
}, "strip", z.ZodTypeAny, {
    success: boolean;
    errors: {
        timestamp: Date;
        attempt: number;
        error?: any;
    }[];
    attempts: number;
    totalDuration: number;
    finalResult?: any;
}, {
    success: boolean;
    errors: {
        timestamp: Date;
        attempt: number;
        error?: any;
    }[];
    attempts: number;
    totalDuration: number;
    finalResult?: any;
}>;
export type RetryResult<T = any> = {
    success: boolean;
    attempts: number;
    totalDuration: number;
    errors: Array<{
        attempt: number;
        error: any;
        timestamp: Date;
    }>;
    finalResult?: T;
};
export declare const ErrorMetricsSchema: z.ZodObject<{
    totalErrors: z.ZodNumber;
    errorsByCode: z.ZodRecord<z.ZodString, z.ZodNumber>;
    errorsByCategory: z.ZodRecord<z.ZodString, z.ZodNumber>;
    recentErrors: z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        timestamp: z.ZodDate;
        context: z.ZodObject<{
            requestId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            userId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            sessionId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            chainId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            networkId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            transactionHash: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            blockNumber: z.ZodOptional<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>>;
            paymentId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            scheme: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            asset: z.ZodOptional<z.ZodOptional<z.ZodString>>;
            amount: z.ZodOptional<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>>;
            metadata: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>>;
            timestamp: z.ZodOptional<z.ZodDefault<z.ZodDate>>;
        }, "strip", z.ZodTypeAny, {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        }, {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        }>;
    }, "strip", z.ZodTypeAny, {
        code: string;
        timestamp: Date;
        context: {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        };
    }, {
        code: string;
        timestamp: Date;
        context: {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        };
    }>, "many">;
    averageResolutionTime: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    totalErrors: number;
    errorsByCode: Record<string, number>;
    errorsByCategory: Record<string, number>;
    recentErrors: {
        code: string;
        timestamp: Date;
        context: {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        };
    }[];
    averageResolutionTime?: number | undefined;
}, {
    totalErrors: number;
    errorsByCode: Record<string, number>;
    errorsByCategory: Record<string, number>;
    recentErrors: {
        code: string;
        timestamp: Date;
        context: {
            scheme?: string | undefined;
            asset?: string | undefined;
            networkId?: string | undefined;
            timestamp?: Date | undefined;
            chainId?: string | undefined;
            transactionHash?: string | undefined;
            blockNumber?: string | number | undefined;
            requestId?: string | undefined;
            userId?: string | undefined;
            sessionId?: string | undefined;
            paymentId?: string | undefined;
            amount?: string | number | undefined;
            metadata?: Record<string, any> | undefined;
        };
    }[];
    averageResolutionTime?: number | undefined;
}>;
export type ErrorMetrics = z.infer<typeof ErrorMetricsSchema>;
export interface ErrorMonitor {
    recordError(error: FinAIError): void;
    getMetrics(): ErrorMetrics;
    resetMetrics(): void;
    getErrorsByCode(code: ErrorCode): FinAIError[];
}
export declare function isRetryableError(error: FinAIError, retryableCodes: ErrorCode[]): boolean;
export declare function createFinAIError(error: unknown, defaultCode?: ErrorCode, context?: Partial<ErrorContext>): FinAIError;
export declare function assert(condition: boolean, code: ErrorCode, message: string, context?: Partial<ErrorContext>): asserts condition;
export declare const ErrorSchemas: {
    readonly ErrorContext: z.ZodObject<{
        requestId: z.ZodOptional<z.ZodString>;
        userId: z.ZodOptional<z.ZodString>;
        sessionId: z.ZodOptional<z.ZodString>;
        chainId: z.ZodOptional<z.ZodString>;
        networkId: z.ZodOptional<z.ZodString>;
        transactionHash: z.ZodOptional<z.ZodString>;
        blockNumber: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        paymentId: z.ZodOptional<z.ZodString>;
        scheme: z.ZodOptional<z.ZodString>;
        asset: z.ZodOptional<z.ZodString>;
        amount: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        timestamp: z.ZodDefault<z.ZodDate>;
    }, "strip", z.ZodTypeAny, {
        timestamp: Date;
        scheme?: string | undefined;
        asset?: string | undefined;
        networkId?: string | undefined;
        chainId?: string | undefined;
        transactionHash?: string | undefined;
        blockNumber?: string | number | undefined;
        requestId?: string | undefined;
        userId?: string | undefined;
        sessionId?: string | undefined;
        paymentId?: string | undefined;
        amount?: string | number | undefined;
        metadata?: Record<string, any> | undefined;
    }, {
        scheme?: string | undefined;
        asset?: string | undefined;
        networkId?: string | undefined;
        timestamp?: Date | undefined;
        chainId?: string | undefined;
        transactionHash?: string | undefined;
        blockNumber?: string | number | undefined;
        requestId?: string | undefined;
        userId?: string | undefined;
        sessionId?: string | undefined;
        paymentId?: string | undefined;
        amount?: string | number | undefined;
        metadata?: Record<string, any> | undefined;
    }>;
    readonly RetryOptions: z.ZodObject<{
        maxAttempts: z.ZodDefault<z.ZodNumber>;
        baseDelay: z.ZodDefault<z.ZodNumber>;
        maxDelay: z.ZodDefault<z.ZodNumber>;
        backoffFactor: z.ZodDefault<z.ZodNumber>;
        retryableErrors: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        maxAttempts: number;
        baseDelay: number;
        maxDelay: number;
        backoffFactor: number;
        retryableErrors: string[];
    }, {
        maxAttempts?: number | undefined;
        baseDelay?: number | undefined;
        maxDelay?: number | undefined;
        backoffFactor?: number | undefined;
        retryableErrors?: string[] | undefined;
    }>;
    readonly RetryResult: z.ZodObject<{
        success: z.ZodBoolean;
        attempts: z.ZodNumber;
        totalDuration: z.ZodNumber;
        errors: z.ZodArray<z.ZodObject<{
            attempt: z.ZodNumber;
            error: z.ZodAny;
            timestamp: z.ZodDate;
        }, "strip", z.ZodTypeAny, {
            timestamp: Date;
            attempt: number;
            error?: any;
        }, {
            timestamp: Date;
            attempt: number;
            error?: any;
        }>, "many">;
        finalResult: z.ZodOptional<z.ZodAny>;
    }, "strip", z.ZodTypeAny, {
        success: boolean;
        errors: {
            timestamp: Date;
            attempt: number;
            error?: any;
        }[];
        attempts: number;
        totalDuration: number;
        finalResult?: any;
    }, {
        success: boolean;
        errors: {
            timestamp: Date;
            attempt: number;
            error?: any;
        }[];
        attempts: number;
        totalDuration: number;
        finalResult?: any;
    }>;
    readonly ErrorMetrics: z.ZodObject<{
        totalErrors: z.ZodNumber;
        errorsByCode: z.ZodRecord<z.ZodString, z.ZodNumber>;
        errorsByCategory: z.ZodRecord<z.ZodString, z.ZodNumber>;
        recentErrors: z.ZodArray<z.ZodObject<{
            code: z.ZodString;
            timestamp: z.ZodDate;
            context: z.ZodObject<{
                requestId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                userId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                sessionId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                chainId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                networkId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                transactionHash: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                blockNumber: z.ZodOptional<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>>;
                paymentId: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                scheme: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                asset: z.ZodOptional<z.ZodOptional<z.ZodString>>;
                amount: z.ZodOptional<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>>;
                metadata: z.ZodOptional<z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>>;
                timestamp: z.ZodOptional<z.ZodDefault<z.ZodDate>>;
            }, "strip", z.ZodTypeAny, {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            }, {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            }>;
        }, "strip", z.ZodTypeAny, {
            code: string;
            timestamp: Date;
            context: {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            };
        }, {
            code: string;
            timestamp: Date;
            context: {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            };
        }>, "many">;
        averageResolutionTime: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        totalErrors: number;
        errorsByCode: Record<string, number>;
        errorsByCategory: Record<string, number>;
        recentErrors: {
            code: string;
            timestamp: Date;
            context: {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            };
        }[];
        averageResolutionTime?: number | undefined;
    }, {
        totalErrors: number;
        errorsByCode: Record<string, number>;
        errorsByCategory: Record<string, number>;
        recentErrors: {
            code: string;
            timestamp: Date;
            context: {
                scheme?: string | undefined;
                asset?: string | undefined;
                networkId?: string | undefined;
                timestamp?: Date | undefined;
                chainId?: string | undefined;
                transactionHash?: string | undefined;
                blockNumber?: string | number | undefined;
                requestId?: string | undefined;
                userId?: string | undefined;
                sessionId?: string | undefined;
                paymentId?: string | undefined;
                amount?: string | number | undefined;
                metadata?: Record<string, any> | undefined;
            };
        }[];
        averageResolutionTime?: number | undefined;
    }>;
};
//# sourceMappingURL=errors.d.ts.map