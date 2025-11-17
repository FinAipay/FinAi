import { X402_VERSION, createFinAIError, ERROR_CODES, FinAIError } from '@finai/core';
import { PaymentCache as CacheImpl } from './cache';
export class PaymentMiddleware {
    config;
    facilitatorClient;
    cache;
    rateLimitStore;
    handlers = [];
    constructor(config, facilitatorClient, cache, rateLimitStore) {
        this.config = config;
        this.facilitatorClient = facilitatorClient;
        if (config.cache?.enabled) {
            this.cache = cache || new CacheImpl({
                maxSize: config.cache.maxSize,
                defaultTTL: config.cache.ttl,
                enableCompression: true,
                enableStats: true,
            });
        }
        this.rateLimitStore = rateLimitStore;
    }
    use(handler) {
        this.handlers.push(handler);
    }
    createPaymentHandler(routeConfig, requirementGenerator) {
        return async (context, next) => {
            if (this.config.rateLimit?.enabled && this.rateLimitStore) {
                const isLimited = await this.checkRateLimit(context);
                if (isLimited) {
                    throw createFinAIError(new Error('Rate limit exceeded'), ERROR_CODES.RATE_LIMIT_EXCEEDED, { clientIp: context.clientIp });
                }
            }
            const paymentHeader = context.headers['x-payment'];
            if (!paymentHeader) {
                const requirements = await this.generateRequirements(context, routeConfig, requirementGenerator);
                context.paymentRequirements = requirements;
                throw this.createPaymentRequiredError(requirements);
            }
            try {
                const paymentPayload = this.parsePaymentPayload(paymentHeader);
                context.paymentPayload = paymentPayload;
                await this.validatePaymentPayload(paymentPayload, context);
                const verificationResult = await this.verifyPayment(paymentPayload, context.paymentRequirements);
                context.verificationResult = verificationResult;
                if (!verificationResult.isValid) {
                    throw createFinAIError(new Error(`Payment verification failed: ${verificationResult.invalidReason}`), ERROR_CODES.PROTOCOL_INVALID_SIGNATURE, { invalidReason: verificationResult.invalidReason });
                }
                for (const handler of this.handlers) {
                    await handler(context, async () => { });
                }
                const settlementResult = await this.settlePayment(paymentPayload, context.paymentRequirements);
                context.settlementResult = settlementResult;
                if (!settlementResult.success) {
                    throw createFinAIError(new Error(`Payment settlement failed: ${settlementResult.error}`), ERROR_CODES.CHAIN_TRANSACTION_FAILED, { settlementError: settlementResult.error });
                }
                const settlementHeader = this.createSettlementHeader(settlementResult);
                const result = await next();
                if (result && typeof result === 'object') {
                    result.headers = {
                        ...result.headers,
                        'X-Payment-Response': settlementHeader,
                    };
                }
                return result;
            }
            catch (error) {
                if (error instanceof FinAIError) {
                    throw error;
                }
                throw createFinAIError(error, ERROR_CODES.UNEXPECTED_ERROR, { context });
            }
        };
    }
    async generateRequirements(context, routeConfig, generator) {
        if (generator) {
            return generator(context, routeConfig);
        }
        return {
            scheme: 'exact',
            network: routeConfig.networks?.[0] || 'ethereum',
            maxAmountRequired: routeConfig.amount,
            resource: context.path,
            description: routeConfig.description,
            mimeType: routeConfig.mimeType,
            payTo: routeConfig.recipient,
            maxTimeoutSeconds: this.config.paymentTimeout,
            asset: routeConfig.asset,
            extra: routeConfig.customRequirements,
        };
    }
    parsePaymentPayload(header) {
        try {
            const jsonStr = Buffer.from(header, 'base64').toString('utf-8');
            const payload = JSON.parse(jsonStr);
            if (!payload.x402Version || !payload.scheme || !payload.network || !payload.payload) {
                throw new Error('Invalid payment payload structure');
            }
            return payload;
        }
        catch (error) {
            throw createFinAIError(error, ERROR_CODES.PROTOCOL_INVALID_PAYLOAD, { header });
        }
    }
    async validatePaymentPayload(payload, context) {
        if (payload.x402Version !== X402_VERSION) {
            throw createFinAIError(new Error(`Unsupported x402 version: ${payload.x402Version}`), ERROR_CODES.PROTOCOL_VERSION_MISMATCH, { version: payload.x402Version });
        }
        if (this.config.supportedNetworks.length > 0 &&
            !this.config.supportedNetworks.includes(payload.network)) {
            throw createFinAIError(new Error(`Unsupported network: ${payload.network}`), ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED, { network: payload.network });
        }
        if (context.paymentRequirements) {
            const req = context.paymentRequirements;
            if (payload.scheme !== req.scheme || payload.network !== req.network) {
                throw createFinAIError(new Error('Payment payload does not match requirements'), ERROR_CODES.PROTOCOL_INVALID_PAYLOAD, { payload, requirements: req });
            }
        }
    }
    async verifyPayment(payload, requirements) {
        if (this.config.localMode) {
            throw new Error('Local verification not implemented');
        }
        if (!this.facilitatorClient) {
            throw createFinAIError(new Error('No facilitator client configured'), ERROR_CODES.CONFIG_MISSING);
        }
        if (this.cache) {
            const cached = await this.cache.getPaymentResult(payload, requirements);
            if (cached) {
                return cached;
            }
        }
        const response = await this.facilitatorClient.verifyPayment(payload, requirements);
        if (!response.success) {
            throw createFinAIError(new Error(response.error || 'Verification failed'), ERROR_CODES.PROTOCOL_INVALID_SIGNATURE);
        }
        if (this.cache) {
            await this.cache.cachePaymentResult(payload, requirements, response.data, response.success);
        }
        return response.data;
    }
    async settlePayment(payload, requirements) {
        if (!this.facilitatorClient) {
            throw createFinAIError(new Error('No facilitator client configured'), ERROR_CODES.CONFIG_MISSING);
        }
        const response = await this.facilitatorClient.settlePayment(payload, requirements);
        if (!response.success) {
            throw createFinAIError(new Error(response.error || 'Settlement failed'), ERROR_CODES.CHAIN_TRANSACTION_FAILED);
        }
        return response.data;
    }
    async checkRateLimit(context) {
        if (!this.rateLimitStore || !this.config.rateLimit) {
            return false;
        }
        const key = `${context.clientIp}:${context.path}`;
        return this.rateLimitStore.isLimited(key, this.config.rateLimit.maxRequests, this.config.rateLimit.windowMs);
    }
    createPaymentRequiredError(requirements) {
        const response = {
            x402Version: X402_VERSION,
            accepts: [requirements],
        };
        const error = new FinAIError(ERROR_CODES.PAYMENT_INSUFFICIENT_FUNDS, 'Payment required', { requirements }, true, 402);
        error.responseData = response;
        return error;
    }
    createSettlementHeader(settlementResult) {
        const response = {
            success: settlementResult.success,
            txHash: settlementResult.txHash,
            networkId: settlementResult.networkId,
            timestamp: new Date().toISOString(),
        };
        return Buffer.from(JSON.stringify(response)).toString('base64');
    }
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    getConfig() {
        return { ...this.config };
    }
}
//# sourceMappingURL=middleware.js.map