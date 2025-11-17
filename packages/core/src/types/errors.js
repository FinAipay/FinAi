import { z } from 'zod';
export const ERROR_CATEGORIES = {
    SYSTEM: 'SYSTEM',
    BUSINESS: 'BUSINESS',
    CHAIN: 'CHAIN',
    NETWORK: 'NETWORK',
    THIRD_PARTY: 'THIRD_PARTY',
};
export const ERROR_CODES = {
    CONFIG_INVALID: 'CONFIG_INVALID',
    CONFIG_MISSING: 'CONFIG_MISSING',
    INITIALIZATION_FAILED: 'INITIALIZATION_FAILED',
    VALIDATION_FAILED: 'VALIDATION_FAILED',
    SERIALIZATION_FAILED: 'SERIALIZATION_FAILED',
    DESERIALIZATION_FAILED: 'DESERIALIZATION_FAILED',
    ENCRYPTION_FAILED: 'ENCRYPTION_FAILED',
    DECRYPTION_FAILED: 'DECRYPTION_FAILED',
    UNEXPECTED_ERROR: 'UNEXPECTED_ERROR',
    NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
    TIMEOUT: 'TIMEOUT',
    PAYMENT_INSUFFICIENT_FUNDS: 'PAYMENT_INSUFFICIENT_FUNDS',
    PAYMENT_EXPIRED: 'PAYMENT_EXPIRED',
    PAYMENT_ALREADY_PROCESSED: 'PAYMENT_ALREADY_PROCESSED',
    PAYMENT_INVALID_AMOUNT: 'PAYMENT_INVALID_AMOUNT',
    PAYMENT_INVALID_RECIPIENT: 'PAYMENT_INVALID_RECIPIENT',
    PAYMENT_INVALID_ASSET: 'PAYMENT_INVALID_ASSET',
    AUTHORIZATION_DENIED: 'AUTHORIZATION_DENIED',
    PERMISSION_DENIED: 'PERMISSION_DENIED',
    RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
    RESOURCE_UNAVAILABLE: 'RESOURCE_UNAVAILABLE',
    RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
    CHAIN_CONNECTION_FAILED: 'CHAIN_CONNECTION_FAILED',
    CHAIN_TRANSACTION_FAILED: 'CHAIN_TRANSACTION_FAILED',
    CHAIN_TRANSACTION_REVERTED: 'CHAIN_TRANSACTION_REVERTED',
    CHAIN_INSUFFICIENT_BALANCE: 'CHAIN_INSUFFICIENT_BALANCE',
    CHAIN_INVALID_ADDRESS: 'CHAIN_INVALID_ADDRESS',
    CHAIN_INVALID_SIGNATURE: 'CHAIN_INVALID_SIGNATURE',
    CHAIN_NONCE_TOO_LOW: 'CHAIN_NONCE_TOO_LOW',
    CHAIN_GAS_TOO_LOW: 'CHAIN_GAS_TOO_LOW',
    CHAIN_GAS_PRICE_TOO_LOW: 'CHAIN_GAS_PRICE_TOO_LOW',
    CHAIN_BLOCK_NOT_FOUND: 'CHAIN_BLOCK_NOT_FOUND',
    CHAIN_TRANSACTION_NOT_FOUND: 'CHAIN_TRANSACTION_NOT_FOUND',
    CHAIN_UNSUPPORTED_OPERATION: 'CHAIN_UNSUPPORTED_OPERATION',
    NETWORK_UNAVAILABLE: 'NETWORK_UNAVAILABLE',
    NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
    RPC_REQUEST_FAILED: 'RPC_REQUEST_FAILED',
    RPC_INVALID_RESPONSE: 'RPC_INVALID_RESPONSE',
    RPC_RATE_LIMITED: 'RPC_RATE_LIMITED',
    RPC_METHOD_NOT_FOUND: 'RPC_METHOD_NOT_FOUND',
    THIRD_PARTY_SERVICE_UNAVAILABLE: 'THIRD_PARTY_SERVICE_UNAVAILABLE',
    THIRD_PARTY_RATE_LIMITED: 'THIRD_PARTY_RATE_LIMITED',
    THIRD_PARTY_INVALID_RESPONSE: 'THIRD_PARTY_INVALID_RESPONSE',
    THIRD_PARTY_AUTHENTICATION_FAILED: 'THIRD_PARTY_AUTHENTICATION_FAILED',
    PROTOCOL_VERSION_MISMATCH: 'PROTOCOL_VERSION_MISMATCH',
    PROTOCOL_INVALID_PAYLOAD: 'PROTOCOL_INVALID_PAYLOAD',
    PROTOCOL_INVALID_REQUIREMENTS: 'PROTOCOL_INVALID_REQUIREMENTS',
    PROTOCOL_SCHEME_NOT_SUPPORTED: 'PROTOCOL_SCHEME_NOT_SUPPORTED',
    PROTOCOL_NETWORK_NOT_SUPPORTED: 'PROTOCOL_NETWORK_NOT_SUPPORTED',
    PROTOCOL_INVALID_SIGNATURE: 'PROTOCOL_INVALID_SIGNATURE',
    PROTOCOL_INVALID_AUTHORIZATION: 'PROTOCOL_INVALID_AUTHORIZATION',
};
export const ErrorContextSchema = z.object({
    requestId: z.string().optional(),
    userId: z.string().optional(),
    sessionId: z.string().optional(),
    chainId: z.string().optional(),
    networkId: z.string().optional(),
    transactionHash: z.string().optional(),
    blockNumber: z.union([z.string(), z.number()]).optional(),
    paymentId: z.string().optional(),
    scheme: z.string().optional(),
    asset: z.string().optional(),
    amount: z.union([z.string(), z.number()]).optional(),
    metadata: z.record(z.any()).optional(),
    timestamp: z.date().default(() => new Date()),
});
export class FinAIError extends Error {
    code;
    category;
    context;
    isOperational;
    httpStatusCode;
    originalError;
    constructor(code, message, context = {}, isOperational = true, httpStatusCode, originalError) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.category = this.getCategoryFromCode(code);
        this.context = {
            timestamp: new Date(),
            ...context,
        };
        this.isOperational = isOperational;
        this.httpStatusCode = httpStatusCode;
        this.originalError = originalError;
        Error.captureStackTrace(this, this.constructor);
    }
    getCategoryFromCode(code) {
        const codeNumber = parseInt(code.split('_')[1] || '0');
        if (codeNumber >= 1000 && codeNumber < 2000)
            return ERROR_CATEGORIES.SYSTEM;
        if (codeNumber >= 2000 && codeNumber < 3000)
            return ERROR_CATEGORIES.BUSINESS;
        if (codeNumber >= 3000 && codeNumber < 4000)
            return ERROR_CATEGORIES.CHAIN;
        if (codeNumber >= 4000 && codeNumber < 5000)
            return ERROR_CATEGORIES.NETWORK;
        if (codeNumber >= 5000 && codeNumber < 6000)
            return ERROR_CATEGORIES.THIRD_PARTY;
        return ERROR_CATEGORIES.SYSTEM;
    }
    toJSON() {
        return {
            name: this.name,
            code: this.code,
            category: this.category,
            message: this.message,
            context: this.context,
            isOperational: this.isOperational,
            httpStatusCode: this.httpStatusCode,
            stack: this.stack,
            originalError: this.originalError ? {
                name: this.originalError.name,
                message: this.originalError.message,
                stack: this.originalError.stack,
            } : undefined,
        };
    }
    toObject() {
        const json = this.toJSON();
        delete json.stack;
        delete json.originalError?.stack;
        return json;
    }
}
export class SystemError extends FinAIError {
    constructor(code, message, context, originalError) {
        super(code, message, context || {}, true, 500, originalError);
    }
}
export class ConfigurationError extends SystemError {
    constructor(message, field, originalError) {
        super(ERROR_CODES.CONFIG_INVALID, message, { metadata: { field } }, originalError);
    }
}
export class ValidationError extends SystemError {
    constructor(message, field, value, originalError) {
        super(ERROR_CODES.VALIDATION_FAILED, message, {
            metadata: {
                field,
                value: typeof value === 'object' ? JSON.stringify(value) : value
            }
        }, originalError);
    }
}
export class BusinessError extends FinAIError {
    constructor(code, message, context, httpStatusCode = 400) {
        super(code, message, context, true, httpStatusCode);
    }
}
export class PaymentError extends BusinessError {
    paymentId;
    amount;
    constructor(code, message, context, paymentId, amount) {
        super(code, message, { ...context, paymentId, amount }, 402);
        this.paymentId = paymentId;
        this.amount = amount;
    }
}
export class AuthorizationError extends BusinessError {
    constructor(message, context) {
        super(ERROR_CODES.AUTHORIZATION_DENIED, message, context, 403);
    }
}
export class ChainError extends FinAIError {
    chainId;
    constructor(code, message, context, chainId, originalError) {
        super(code, message, { ...context, chainId }, true, 502, originalError);
        this.chainId = chainId;
    }
}
export class NetworkError extends FinAIError {
    url;
    constructor(code, message, context, url, originalError) {
        super(code, message, { ...context, metadata: { url } }, true, 502, originalError);
        this.url = url;
    }
}
export class ProtocolError extends FinAIError {
    scheme;
    network;
    constructor(code, message, context, scheme, network) {
        super(code, message, { ...context, scheme, networkId: network }, true, 400);
        this.scheme = scheme;
        this.network = network;
    }
}
export const RetryOptionsSchema = z.object({
    maxAttempts: z.number().int().min(1).default(3),
    baseDelay: z.number().int().min(0).default(1000),
    maxDelay: z.number().int().min(0).default(30000),
    backoffFactor: z.number().min(1).default(2),
    retryableErrors: z.array(z.string()).default([
        ERROR_CODES.NETWORK_TIMEOUT,
        ERROR_CODES.NETWORK_UNAVAILABLE,
        ERROR_CODES.RPC_REQUEST_FAILED,
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
    ]),
});
export const RetryResultSchema = z.object({
    success: z.boolean(),
    attempts: z.number(),
    totalDuration: z.number(),
    errors: z.array(z.object({
        attempt: z.number(),
        error: z.any(),
        timestamp: z.date(),
    })),
    finalResult: z.any().optional(),
});
export const ErrorMetricsSchema = z.object({
    totalErrors: z.number(),
    errorsByCode: z.record(z.number()),
    errorsByCategory: z.record(z.number()),
    recentErrors: z.array(z.object({
        code: z.string(),
        timestamp: z.date(),
        context: ErrorContextSchema.partial(),
    })),
    averageResolutionTime: z.number().optional(),
});
export function isRetryableError(error, retryableCodes) {
    return retryableCodes.includes(error.code) && error.isOperational;
}
export function createFinAIError(error, defaultCode = ERROR_CODES.UNEXPECTED_ERROR, context) {
    if (error instanceof FinAIError) {
        return error;
    }
    const originalError = error instanceof Error ? error : new Error(String(error));
    return new SystemError(defaultCode, originalError.message, context, originalError);
}
export function assert(condition, code, message, context) {
    if (!condition) {
        throw new SystemError(code, message, context);
    }
}
export const ErrorSchemas = {
    ErrorContext: ErrorContextSchema,
    RetryOptions: RetryOptionsSchema,
    RetryResult: RetryResultSchema,
    ErrorMetrics: ErrorMetricsSchema,
};
//# sourceMappingURL=errors.js.map