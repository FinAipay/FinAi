"use strict";
/**
 * FinAI Payment Client
 *
 * High-level client for making payments using the x402 protocol.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentClient = void 0;
const core_1 = require("@finai/core");
/**
 * Main payment client class
 */
class PaymentClient {
    config;
    constructor(config) {
        this.config = {
            timeout: 30000,
            retry: {
                maxAttempts: 3,
                baseDelay: 1000,
            },
            ...config,
        };
    }
    /**
     * Make a payment request
     */
    async request(request) {
        try {
            // Step 1: Make initial request to get payment requirements
            const requirements = request.requirements || await this.getPaymentRequirements(request);
            // Step 2: Create payment payload
            const payload = await this.createPaymentPayload(requirements);
            // Step 3: Make payment request with X-PAYMENT header
            const result = await this.makePaymentRequest(request, payload);
            return result;
        }
        catch (error) {
            const finAIError = (0, core_1.createFinAIError)(error, core_1.ERROR_CODES.UNEXPECTED_ERROR);
            return {
                success: false,
                error: finAIError.message,
                txHash: '',
                statusCode: 500,
            };
        }
    }
    /**
     * Get payment requirements from server
     */
    async getPaymentRequirements(request) {
        const url = `${request.serverUrl}${request.resource}`;
        const fetchOptions = {
            method: request.method || 'GET',
            signal: AbortSignal.timeout(this.config.timeout),
        };
        if (request.headers) {
            fetchOptions.headers = request.headers;
        }
        if (request.body) {
            fetchOptions.body = JSON.stringify(request.body);
        }
        try {
            const response = await fetch(url, fetchOptions);
            if (response.status !== 402) {
                throw new Error(`Expected 402 Payment Required, got ${response.status}`);
            }
            const paymentResponse = await response.json();
            // Validate response structure
            if (!paymentResponse.x402Version || !paymentResponse.accepts) {
                throw new Error('Invalid payment required response');
            }
            // For now, select the first payment requirement
            // In practice, you'd want to select based on user preferences
            const requirements = paymentResponse.accepts[0];
            if (!requirements) {
                throw new Error('No payment requirements available');
            }
            return requirements;
        }
        catch (error) {
            throw (0, core_1.createFinAIError)(error, core_1.ERROR_CODES.NETWORK_UNAVAILABLE, { metadata: { url, method: request.method } });
        }
    }
    /**
     * Create payment payload for requirements
     */
    async createPaymentPayload(requirements) {
        if (!this.config.signer) {
            throw (0, core_1.createFinAIError)(new Error('No signer configured for payment client'), core_1.ERROR_CODES.AUTHORIZATION_DENIED, { metadata: { requirements } });
        }
        // Get payment scheme handler
        const schemeHandler = this.config.schemeRegistry.getSchemeHandler(requirements.scheme);
        if (!schemeHandler) {
            throw (0, core_1.createFinAIError)(new Error(`Payment scheme ${requirements.scheme} not supported`), core_1.ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED, { metadata: { requirements } });
        }
        // Create payload using scheme handler
        if (schemeHandler.createPayload) {
            const payload = await schemeHandler.createPayload(requirements, this.config.signer);
            return payload;
        }
        else {
            throw (0, core_1.createFinAIError)(new Error(`Payment scheme ${requirements.scheme} does not support payload creation`), core_1.ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED, { metadata: { requirements } });
        }
    }
    /**
     * Make payment request with X-PAYMENT header
     */
    async makePaymentRequest(request, payload) {
        const url = `${request.serverUrl}${request.resource}`;
        // Encode payload as base64
        const payloadJson = JSON.stringify(payload);
        const payloadBase64 = Buffer.from(payloadJson).toString('base64');
        // Prepare headers
        const headers = {
            ...request.headers,
            'X-PAYMENT': payloadBase64,
            'Content-Type': 'application/json',
        };
        const fetchOptions = {
            method: request.method || 'GET',
            headers,
            signal: AbortSignal.timeout(this.config.timeout),
        };
        if (request.body) {
            fetchOptions.body = JSON.stringify(request.body);
        }
        try {
            const response = await fetch(url, fetchOptions);
            // Check for X-PAYMENT-RESPONSE header
            const paymentResponseHeader = response.headers.get('X-PAYMENT-RESPONSE');
            let txHash = '';
            if (paymentResponseHeader) {
                try {
                    const paymentResponse = JSON.parse(Buffer.from(paymentResponseHeader, 'base64').toString());
                    txHash = paymentResponse.txHash || '';
                }
                catch (error) {
                    console.warn('Failed to parse X-PAYMENT-RESPONSE header:', error);
                }
            }
            if (response.ok) {
                const data = await response.json().catch(() => null);
                return {
                    success: true,
                    data,
                    txHash,
                    headers: Object.fromEntries(response.headers.entries()),
                    statusCode: response.status,
                };
            }
            else {
                const errorText = await response.text().catch(() => 'Unknown error');
                return {
                    success: false,
                    error: errorText,
                    txHash,
                    headers: Object.fromEntries(response.headers.entries()),
                    statusCode: response.status,
                };
            }
        }
        catch (error) {
            throw (0, core_1.createFinAIError)(error, core_1.ERROR_CODES.NETWORK_UNAVAILABLE, { metadata: { url, method: request.method } });
        }
    }
    /**
     * Set default signer
     */
    setSigner(signer) {
        this.config.signer = signer;
    }
    /**
     * Get token manager
     */
    getTokenManager() {
        return this.config.tokenManager;
    }
    /**
     * Get scheme registry
     */
    getSchemeRegistry() {
        return this.config.schemeRegistry;
    }
    /**
     * Update configuration
     */
    updateConfig(updates) {
        this.config = { ...this.config, ...updates };
    }
}
exports.PaymentClient = PaymentClient;
