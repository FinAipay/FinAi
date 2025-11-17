import { X402_VERSION, createFinAIError, ERROR_CODES } from '@finai/core';
import { ConnectionPoolManager } from '@finai/chains';
import { FacilitatorConfigManager } from './config-manager';
class PaymentCache {
    cache = new Map();
    maxSize;
    constructor(maxSize = 1000) {
        this.maxSize = maxSize;
    }
    generateKey(payload, requirements) {
        const auth = payload.payload.authorization || payload.payload;
        const from = auth.from || 'unknown';
        const to = auth.to || requirements.payTo || 'unknown';
        const value = auth.value || 'unknown';
        return `${payload.scheme}:${payload.network}:${from}:${to}:${value}:${requirements.asset}`;
    }
    set(payload, requirements, result, ttlMs) {
        if (this.cache.size >= this.maxSize) {
            const firstKey = this.cache.keys().next().value;
            this.cache.delete(firstKey);
        }
        const key = this.generateKey(payload, requirements);
        this.cache.set(key, {
            value: result,
            expiry: Date.now() + ttlMs,
        });
    }
    get(payload, requirements) {
        const key = this.generateKey(payload, requirements);
        const entry = this.cache.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiry) {
            this.cache.delete(key);
            return null;
        }
        return entry.value;
    }
    clear() {
        this.cache.clear();
    }
    size() {
        return this.cache.size;
    }
}
export class FacilitatorService {
    connectionPools;
    schemeRegistry;
    configManager;
    clientFactories = new Map();
    networkConfigs = new Map();
    schemeConfigs = new Map();
    paymentCache;
    activeRequests = 0;
    requestQueue = [];
    metrics;
    constructor(config, schemeRegistry, configFile) {
        this.schemeRegistry = schemeRegistry;
        this.connectionPools = new ConnectionPoolManager(config.connectionPool);
        this.configManager = new FacilitatorConfigManager(config, configFile);
        this.config = config;
        this.setupConfigListeners();
        this.initializeConfigs();
        this.paymentCache = new PaymentCache(1000);
        this.initializeMetrics();
        if (config.monitoring.metricsEnabled) {
            this.startMetricsCollection();
        }
    }
    setupConfigListeners() {
        this.configManager.on('configUpdate', (event) => {
            console.log(`Configuration updated: ${event.type} - ${event.key}`);
            if (event.type.includes('network') || event.type.includes('scheme')) {
                this.initializeConfigs();
            }
            if (event.type === 'performance_updated') {
                this.handlePerformanceConfigUpdate(event.newValue);
            }
            if (event.type === 'settlement_updated') {
                this.handleSettlementConfigUpdate(event.newValue);
            }
        });
    }
    handlePerformanceConfigUpdate(newConfig) {
        if (newConfig.maxConcurrentRequests) {
            console.log(`Adjusting connection pools for max concurrent requests: ${newConfig.maxConcurrentRequests}`);
        }
    }
    handleSettlementConfigUpdate(newConfig) {
        console.log(`Settlement configuration updated: timeout=${newConfig.timeout}, retries=${newConfig.retryAttempts}`);
    }
    initializeConfigs() {
        for (const network of this.config.networks) {
            this.networkConfigs.set(network.id, network);
        }
        for (const scheme of this.config.schemes) {
            this.schemeConfigs.set(scheme.id, scheme);
        }
    }
    initializeMetrics() {
        this.metrics = {
            requestsTotal: 0,
            requestsByNetwork: new Map(),
            requestsByScheme: new Map(),
            errorsTotal: 0,
            averageResponseTime: 0,
            uptime: Date.now(),
        };
    }
    startMetricsCollection() {
        setInterval(() => {
            this.collectMetrics();
        }, 60000);
    }
    collectMetrics() {
        console.log('Metrics collected:', {
            ...this.metrics,
            memoryUsage: process.memoryUsage(),
            uptime: Date.now() - this.metrics.uptime,
        });
    }
    registerChain(chainId, clientFactory) {
        this.clientFactories.set(chainId, clientFactory);
    }
    async verifyPayment(payload, requirements) {
        return this.executeWithConcurrencyControl(async () => {
            const startTime = Date.now();
            const networkId = requirements.network;
            const schemeId = requirements.scheme;
            try {
                this.metrics.requestsTotal++;
                this.metrics.requestsByNetwork.set(networkId, (this.metrics.requestsByNetwork.get(networkId) || 0) + 1);
                this.metrics.requestsByScheme.set(schemeId, (this.metrics.requestsByScheme.get(schemeId) || 0) + 1);
                if (this.config.performance.cacheEnabled) {
                    const cachedResult = this.paymentCache.get(payload, requirements);
                    if (cachedResult) {
                        const responseTime = Date.now() - startTime;
                        this.metrics.averageResponseTime =
                            (this.metrics.averageResponseTime + responseTime) / 2;
                        return cachedResult;
                    }
                }
                this.validatePaymentRequest(payload, requirements);
                const client = await this.getOptimalChainClient(requirements.network);
                const schemeHandler = this.getOptimalSchemeHandler(requirements.scheme, requirements.network);
                if (!schemeHandler) {
                    return {
                        isValid: false,
                        invalidReason: 'invalid_scheme'
                    };
                }
                const result = await this.withTimeout(schemeHandler.verify(payload.payload, requirements, client), this.config.settlement.timeout);
                if (this.config.performance.cacheEnabled && result.isValid) {
                    const ttlMs = this.config.performance.cacheTTL * 1000;
                    this.paymentCache.set(payload, requirements, result, ttlMs);
                }
                const responseTime = Date.now() - startTime;
                this.metrics.averageResponseTime =
                    (this.metrics.averageResponseTime + responseTime) / 2;
                return result;
            }
            catch (error) {
                this.metrics.errorsTotal++;
                console.error('Payment verification error:', error);
                const responseTime = Date.now() - startTime;
                this.metrics.averageResponseTime =
                    (this.metrics.averageResponseTime + responseTime) / 2;
                const invalidReason = this.mapErrorToEnum(error);
                return {
                    isValid: false,
                    invalidReason
                };
            }
        });
    }
    async settlePayment(payload, requirements) {
        try {
            this.validatePaymentRequest(payload, requirements);
            const client = await this.getChainClient(requirements.network);
            const schemeHandler = this.schemeRegistry.getSchemeHandler(requirements.scheme);
            if (!schemeHandler) {
                return {
                    success: false,
                    errorReason: 'invalid_scheme',
                    transaction: '',
                    network: requirements.network
                };
            }
            if (!schemeHandler.capabilities.includes('settlement')) {
                return {
                    success: false,
                    errorReason: 'invalid_scheme',
                    transaction: '',
                    network: requirements.network
                };
            }
            const result = await schemeHandler.settle(payload.payload, requirements, client, undefined);
            if (result.success) {
                return {
                    success: true,
                    transaction: result.transaction || result.txHash || '',
                    network: result.network || result.networkId || requirements.network,
                    payer: result.payer
                };
            }
            else {
                return {
                    success: false,
                    errorReason: this.mapErrorToEnum(result.errorReason || result.error || 'internal_error'),
                    transaction: '',
                    network: requirements.network
                };
            }
        }
        catch (error) {
            console.error('Payment settlement error:', error);
            const errorReason = this.mapErrorToEnum(error);
            return {
                success: false,
                errorReason,
                transaction: '',
                network: requirements.network
            };
        }
    }
    getSupportedKinds() {
        const kinds = [];
        for (const scheme of this.schemeRegistry.getAllSchemes()) {
            for (const network of scheme.supportedNetworks) {
                if (this.networkConfigs.has(network)) {
                    kinds.push({
                        x402Version: 1,
                        scheme: scheme.scheme,
                        network,
                    });
                }
            }
        }
        return { kinds };
    }
    getNetworkInfo(networkId) {
        return this.networkConfigs.get(networkId) || null;
    }
    getSchemeInfo(schemeId) {
        return this.schemeConfigs.get(schemeId) || null;
    }
    getMetrics() {
        return {
            ...this.metrics,
            uptime: Date.now() - this.metrics.uptime,
        };
    }
    async getHealthStatus() {
        const healthStatus = {};
        for (const [networkId, networkConfig] of this.networkConfigs) {
            try {
                const pool = this.connectionPools.getPool(networkId, () => {
                    throw new Error('Factory not available');
                });
                const health = await pool.checkHealth();
                healthStatus[networkId] = {
                    status: health.status,
                    responseTime: health.duration,
                    lastCheck: health.timestamp,
                    config: {
                        name: networkConfig.name,
                        type: networkConfig.type,
                        requiredConfirmations: networkConfig.requiredConfirmations,
                    },
                };
            }
            catch (error) {
                healthStatus[networkId] = {
                    status: 'error',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    config: {
                        name: networkConfig.name,
                        type: networkConfig.type,
                    },
                };
            }
        }
        return healthStatus;
    }
    async updateConfig(updates) {
        try {
            const result = await this.configManager.updateConfig(updates);
            return {
                success: result.isValid,
                errors: result.errors,
                warnings: result.warnings,
            };
        }
        catch (error) {
            return {
                success: false,
                errors: [error instanceof Error ? error.message : 'Configuration update failed'],
            };
        }
    }
    async updateNetwork(networkId, config) {
        try {
            const result = await this.configManager.updateNetwork(networkId, config);
            return {
                success: result.isValid,
                errors: result.errors,
            };
        }
        catch (error) {
            return {
                success: false,
                errors: [error instanceof Error ? error.message : 'Network update failed'],
            };
        }
    }
    async updateScheme(schemeId, config) {
        try {
            const result = await this.configManager.updateScheme(schemeId, config);
            return {
                success: result.isValid,
                errors: result.errors,
            };
        }
        catch (error) {
            return {
                success: false,
                errors: [error instanceof Error ? error.message : 'Scheme update failed'],
            };
        }
    }
    async saveConfig(filePath) {
        try {
            await this.configManager.saveToFile(filePath);
            return { success: true };
        }
        catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to save configuration',
            };
        }
    }
    async loadConfig(filePath) {
        try {
            const result = await this.configManager.loadFromFile(filePath);
            return {
                success: result.isValid,
                errors: result.errors,
                warnings: result.warnings,
            };
        }
        catch (error) {
            return {
                success: false,
                errors: [error instanceof Error ? error.message : 'Failed to load configuration'],
            };
        }
    }
    getConfigManager() {
        return this.configManager;
    }
    validatePaymentRequest(payload, requirements) {
        if (payload.x402Version !== X402_VERSION) {
            throw createFinAIError(new Error(`Unsupported x402 version: ${payload.x402Version}`), ERROR_CODES.PROTOCOL_VERSION_MISMATCH);
        }
        if (!this.config.supportedNetworks.includes(payload.network)) {
            throw createFinAIError(new Error(`Unsupported network: ${payload.network}`), ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED);
        }
        if (!this.config.supportedSchemes.includes(payload.scheme)) {
            throw createFinAIError(new Error(`Unsupported scheme: ${payload.scheme}`), ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED);
        }
        if (payload.scheme !== requirements.scheme || payload.network !== requirements.network) {
            throw createFinAIError(new Error('Payment payload does not match requirements'), ERROR_CODES.PROTOCOL_INVALID_PAYLOAD);
        }
    }
    async getOptimalChainClient(chainId) {
        const factory = this.clientFactories.get(chainId);
        if (!factory) {
            throw createFinAIError(new Error(`No client factory registered for chain: ${chainId}`), ERROR_CODES.CHAIN_CONNECTION_FAILED);
        }
        const pool = this.connectionPools.getPool(chainId, factory);
        return pool.borrow();
    }
    getOptimalSchemeHandler(schemeId, networkId) {
        let handler = this.schemeRegistry.getSchemeHandler(schemeId);
        if (handler && this.isSchemeSupportedOnNetwork(schemeId, networkId)) {
            return handler;
        }
        const schemeConfig = this.schemeConfigs.get(schemeId);
        if (!schemeConfig)
            return null;
        for (const [altSchemeId, altConfig] of this.schemeConfigs) {
            if (altSchemeId !== schemeId &&
                altConfig.supportedNetworks.includes(networkId) &&
                altConfig.capabilities.includes('verification')) {
                handler = this.schemeRegistry.getSchemeHandler(altSchemeId);
                if (handler)
                    return handler;
            }
        }
        return null;
    }
    isSchemeSupportedOnNetwork(schemeId, networkId) {
        const schemeConfig = this.schemeConfigs.get(schemeId);
        return schemeConfig ? schemeConfig.supportedNetworks.includes(networkId) : false;
    }
    async executeWithConcurrencyControl(operation) {
        return new Promise((resolve, reject) => {
            const execute = async () => {
                this.activeRequests++;
                try {
                    const result = await operation();
                    resolve(result);
                }
                catch (error) {
                    reject(error);
                }
                finally {
                    this.activeRequests--;
                    this.processQueue();
                }
            };
            if (this.activeRequests < this.config.performance.maxConcurrentRequests) {
                execute();
            }
            else {
                this.requestQueue.push(execute);
                if (this.requestQueue.length > this.config.performance.requestQueueSize) {
                    reject(new Error('Request queue is full'));
                }
            }
        });
    }
    processQueue() {
        if (this.requestQueue.length > 0 &&
            this.activeRequests < this.config.performance.maxConcurrentRequests) {
            const nextRequest = this.requestQueue.shift();
            if (nextRequest) {
                nextRequest();
            }
        }
    }
    async withTimeout(promise, timeoutMs) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error(`Operation timed out after ${timeoutMs}ms`));
            }, timeoutMs);
            promise
                .then(resolve)
                .catch(reject)
                .finally(() => clearTimeout(timeout));
        });
    }
    async getChainClient(chainId) {
        return this.getOptimalChainClient(chainId);
    }
    async returnChainClient(chainId, client) {
        const pool = this.connectionPools.getPool(chainId, () => Promise.resolve(client));
        pool.return(client);
    }
    getPoolStats() {
        return this.connectionPools.getAllStats();
    }
    async healthCheck() {
        try {
            if (this.clientFactories.size === 0) {
                return false;
            }
            const healthResults = await this.connectionPools.checkAllHealth();
            return Object.values(healthResults).some(result => result.status === 'pass');
        }
        catch (error) {
            console.error('Health check failed:', error);
            return false;
        }
    }
    mapErrorToEnum(error) {
        if (error instanceof Error) {
            error = error.message;
        }
        const message = error.toLowerCase();
        if (message.includes('authorization not yet valid') || message.includes('valid_after')) {
            return 'invalid_exact_evm_payload_authorization_valid_after';
        }
        if (message.includes('authorization expired') || message.includes('valid_before')) {
            return 'invalid_exact_evm_payload_authorization_valid_before';
        }
        if (message.includes('authorization value') || message.includes('amount mismatch')) {
            return 'invalid_exact_evm_payload_authorization_value';
        }
        if (message.includes('signature') || message.includes('not signed')) {
            return 'invalid_exact_evm_payload_signature';
        }
        if (message.includes('recipient') || message.includes('pay_to mismatch')) {
            return 'invalid_exact_evm_payload_recipient_mismatch';
        }
        if (message.includes('permit deadline') || message.includes('deadline expired')) {
            return 'invalid_exact_permit_evm_payload_deadline';
        }
        if (message.includes('permit signature')) {
            return 'invalid_exact_permit_evm_payload_signature';
        }
        if (message.includes('permit amount')) {
            return 'invalid_exact_permit_evm_payload_amount';
        }
        if (message.includes('permit nonce')) {
            return 'invalid_exact_permit_evm_payload_nonce';
        }
        if (message.includes('router contract') || message.includes('permit router')) {
            return 'invalid_exact_permit_evm_payload_router_contract';
        }
        if (message.includes('svm') && message.includes('transaction')) {
            return 'invalid_exact_svm_payload_transaction';
        }
        if (message.includes('amount mismatch') && message.includes('svm')) {
            return 'invalid_exact_svm_payload_transaction_amount_mismatch';
        }
        if (message.includes('create ata') && message.includes('instruction')) {
            return 'invalid_exact_svm_payload_transaction_create_ata_instruction';
        }
        if (message.includes('ata') && message.includes('payee')) {
            return 'invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_payee';
        }
        if (message.includes('ata') && message.includes('asset')) {
            return 'invalid_exact_svm_payload_transaction_create_ata_instruction_incorrect_asset';
        }
        if (message.includes('instructions') && !message.includes('length')) {
            return 'invalid_exact_svm_payload_transaction_instructions';
        }
        if (message.includes('instructions length')) {
            return 'invalid_exact_svm_payload_transaction_instructions_length';
        }
        if (message.includes('compute limit')) {
            return 'invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction';
        }
        if (message.includes('compute price') && !message.includes('too high')) {
            return 'invalid_exact_svm_payload_transaction_instructions_compute_price_instruction';
        }
        if (message.includes('compute price') && message.includes('too high')) {
            return 'invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high';
        }
        if (message.includes('not spl token transfer')) {
            return 'invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked';
        }
        if (message.includes('not token 2022 transfer')) {
            return 'invalid_exact_svm_payload_transaction_instruction_not_token_2022_transfer_checked';
        }
        if (message.includes('fee payer') && message.includes('included')) {
            return 'invalid_exact_svm_payload_transaction_fee_payer_included_in_instruction_accounts';
        }
        if (message.includes('fee payer') && message.includes('transferring')) {
            return 'invalid_exact_svm_payload_transaction_fee_payer_transferring_funds';
        }
        if (message.includes('not a transfer instruction')) {
            return 'invalid_exact_svm_payload_transaction_not_a_transfer_instruction';
        }
        if (message.includes('receiver ata') && message.includes('not found')) {
            return 'invalid_exact_svm_payload_transaction_receiver_ata_not_found';
        }
        if (message.includes('sender ata') && message.includes('not found')) {
            return 'invalid_exact_svm_payload_transaction_sender_ata_not_found';
        }
        if (message.includes('simulation failed')) {
            return 'invalid_exact_svm_payload_transaction_simulation_failed';
        }
        if (message.includes('transfer to incorrect ata')) {
            return 'invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata';
        }
        if (message.includes('block height exceeded')) {
            return 'settle_exact_svm_block_height_exceeded';
        }
        if (message.includes('confirmation timed out')) {
            return 'settle_exact_svm_transaction_confirmation_timed_out';
        }
        if (message.includes('insufficient funds') || message.includes('not enough')) {
            return 'insufficient_funds';
        }
        if (message.includes('network') && (message.includes('not supported') || message.includes('invalid'))) {
            return 'invalid_network';
        }
        if (message.includes('payload') && message.includes('invalid')) {
            return 'invalid_payload';
        }
        if (message.includes('payment requirements') || message.includes('requirements')) {
            return 'invalid_payment_requirements';
        }
        if (message.includes('scheme') && (message.includes('not supported') || message.includes('invalid'))) {
            return 'invalid_scheme';
        }
        if (message.includes('unsupported scheme')) {
            return 'unsupported_scheme';
        }
        if (message.includes('x402') && message.includes('version')) {
            return 'invalid_x402_version';
        }
        if (message.includes('transaction') && (message.includes('failed') || message.includes('rejected'))) {
            return 'invalid_transaction_state';
        }
        if (message.includes('payment') && message.includes('expired')) {
            return 'payment_expired';
        }
        if (message.includes('invalid payment')) {
            return 'invalid_payment';
        }
        if (message.includes('verify') && message.includes('error')) {
            return 'unexpected_verify_error';
        }
        if (message.includes('settle') && message.includes('error')) {
            return 'unexpected_settle_error';
        }
        return 'internal_error';
    }
    async close() {
        await this.connectionPools.closeAll();
    }
}
//# sourceMappingURL=facilitator.js.map