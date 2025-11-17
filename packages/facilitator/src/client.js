import { X402_VERSION, createFinAIError, ERROR_CODES } from '@finai/core';
export class FacilitatorClient {
    config;
    constructor(config) {
        this.config = {
            timeout: 30000,
            ...config,
        };
    }
    async verifyPayment(payload, requirements) {
        const requestData = {
            paymentPayload: payload,
            paymentRequirements: requirements,
        };
        return this.makeRequest('/verify', requestData);
    }
    async settlePayment(payload, requirements) {
        const requestData = {
            paymentPayload: payload,
            paymentRequirements: requirements,
        };
        return this.makeRequest('/settle', requestData);
    }
    async getSupportedKinds() {
        return this.makeRequest('/supported', {});
    }
    async healthCheck() {
        try {
            const response = await this.makeRequest('/health', {});
            return response.success;
        }
        catch {
            return false;
        }
    }
    async makeRequest(endpoint, data) {
        const url = `${this.config.baseUrl}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            'X-X402-Version': X402_VERSION.toString(),
            ...this.config.headers,
        };
        if (this.config.apiKey) {
            headers['Authorization'] = `Bearer ${this.config.apiKey}`;
        }
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
            const response = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify(data),
                signal: controller.signal,
            });
            clearTimeout(timeoutId);
            if (!response.ok) {
                throw createFinAIError(new Error(`HTTP ${response.status}: ${response.statusText}`), ERROR_CODES.CHAIN_TRANSACTION_FAILED, { status: response.status, url });
            }
            const result = await response.json();
            return {
                success: true,
                data: result,
            };
        }
        catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
                throw createFinAIError(new Error('Request timeout'), ERROR_CODES.CHAIN_TRANSACTION_FAILED, { url, timeout: this.config.timeout });
            }
            if (error instanceof Error && 'code' in error) {
                throw error;
            }
            throw createFinAIError(error, ERROR_CODES.CHAIN_TRANSACTION_FAILED, { url });
        }
    }
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    getConfig() {
        return { ...this.config };
    }
}
//# sourceMappingURL=client.js.map