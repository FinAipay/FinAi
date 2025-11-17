/**
 * FinAI Facilitator HTTP Client
 *
 * HTTP client for communicating with FinAI Facilitator services.
 */

import {
  PaymentPayload,
  PaymentRequirements,
  ApiResponse,
  X402_VERSION,
  createFinAIError,
  ERROR_CODES
} from '@finai/core';

export interface FacilitatorClientConfig {
  /** Base URL of the facilitator service */
  baseUrl: string;

  /** Request timeout in milliseconds */
  timeout?: number;

  /** API key for authentication (optional) */
  apiKey?: string;

  /** Custom headers */
  headers?: Record<string, string>;
}

export interface VerifyResponse {
  isValid: boolean;
  payer?: string;
  invalidReason?: string;
}

export interface SettleResponse {
  success: boolean;
  transaction: string;
  network: string;
  payer: string;
  errorReason?: string;
}

export interface SupportedKindsResponse {
  kinds: Array<{
    x402Version: number;
    scheme: string;
    network: string;
  }>;
}

/**
 * HTTP client for FinAI Facilitator services
 */
export class FacilitatorClient {
  private config: FacilitatorClientConfig;

  constructor(config: FacilitatorClientConfig) {
    this.config = {
      timeout: 30000,
      ...config,
    };
  }

  /**
   * Verify a payment authorization
   */
  async verifyPayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<ApiResponse<VerifyResponse>> {
    // Convert to JSON-safe format (BigInt -> string)
    const requestData = {
      x402Version: payload.x402Version,
      paymentPayload: this.toJsonSafe(payload),
      paymentRequirements: this.toJsonSafe(requirements),
    };

    console.log('🔍 [FacilitatorClient] Sending verify request to:', `${this.config.baseUrl}/verify`);
    console.log('🔍 [FacilitatorClient] Request data:', JSON.stringify(requestData, null, 2));

    return this.makeRequest<VerifyResponse>('/verify', requestData);
  }

  /**
   * Settle a verified payment
   */
  async settlePayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<ApiResponse<SettleResponse>> {
    // Convert to JSON-safe format (BigInt -> string)
    const requestData = {
      x402Version: payload.x402Version,
      paymentPayload: this.toJsonSafe(payload),
      paymentRequirements: this.toJsonSafe(requirements),
    };

    return this.makeRequest<SettleResponse>('/settle', requestData);
  }

  /**
   * Get supported payment schemes and networks
   */
  async getSupportedKinds(): Promise<ApiResponse<SupportedKindsResponse>> {
    return this.makeRequest<SupportedKindsResponse>('/supported', {});
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.makeRequest('/health', {});
      return response.success;
    } catch {
      return false;
    }
  }

  /**
   * Make HTTP request to facilitator
   */
  private async makeRequest<T>(
    endpoint: string,
    data: any
  ): Promise<ApiResponse<T>> {
    const url = `${this.config.baseUrl}${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-X402-Version': X402_VERSION.toString(),
      ...this.config.headers,
    };

    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        this.config.timeout
      );

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw createFinAIError(
          new Error(`HTTP ${response.status}: ${response.statusText}`),
          ERROR_CODES.CHAIN_TRANSACTION_FAILED,
          { status: response.status, url }
        );
      }

      const result = await response.json();

      return {
        success: true,
        data: result,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw createFinAIError(
          new Error('Request timeout'),
          ERROR_CODES.CHAIN_TRANSACTION_FAILED,
          { url, timeout: this.config.timeout }
        );
      }

      if (error instanceof Error && 'code' in error) {
        throw error; // Re-throw FinAIError
      }

      throw createFinAIError(
        error as Error,
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        { url }
      );
    }
  }

  /**
   * Update client configuration
   */
  updateConfig(config: Partial<FacilitatorClientConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): FacilitatorClientConfig {
    return { ...this.config };
  }

  /**
   * Convert object to JSON-safe format (BigInt -> string)
   * This is critical for EIP-712 signatures which use BigInt internally
   * but must be transmitted as strings
   */
  private toJsonSafe(data: any): any {
    if (data === null || data === undefined) {
      return data;
    }

    if (typeof data === 'bigint') {
      return data.toString();
    }

    if (Array.isArray(data)) {
      return data.map(item => this.toJsonSafe(item));
    }

    if (typeof data === 'object') {
      const result: any = {};
      for (const [key, value] of Object.entries(data)) {
        result[key] = this.toJsonSafe(value);
      }
      return result;
    }

    return data;
  }
}
