/**
 * FinAI Payment Client
 *
 * High-level client for making payments using the x402 protocol.
 */

import {
  PaymentRequirements,
  PaymentPayload,
  createFinAIError,
  ERROR_CODES
} from '@finai/core';
import { Signer } from '@finai/core';
import { TokenManager } from '@finai/schemes';
import { PaymentSchemeRegistry } from '@finai/schemes';

export interface PaymentClientConfig {
  /** Default signer for payments */
  signer: Signer;

  /** Token manager for token operations (optional, for advanced token management) */
  tokenManager?: TokenManager;

  /** Payment scheme registry */
  schemeRegistry: PaymentSchemeRegistry;

  /** Default timeout for requests (ms) */
  timeout?: number;

  /** Retry configuration */
  retry?: {
    maxAttempts: number;
    baseDelay: number;
  };
}

export interface PaymentRequest {
  /** Server URL to request payment from */
  serverUrl: string;

  /** Resource path to request */
  resource: string;

  /** HTTP method (default: GET) */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';

  /** Request headers */
  headers?: Record<string, string>;

  /** Request body (for POST/PUT) */
  body?: any;

  /** Expected payment requirements (optional, will be fetched if not provided) */
  requirements?: PaymentRequirements;
}

export interface PaymentResult {
  /** Whether payment was successful */
  success: boolean;

  /** Response data */
  data?: any;

  /** Transaction hash if payment was made */
  txHash: string;

  /** Error message if payment failed */
  error?: string;

  /** Response headers */
  headers?: Record<string, string>;

  /** HTTP status code */
  statusCode?: number;
}

/**
 * Main payment client class
 */
export class PaymentClient {
  private config: Required<PaymentClientConfig>;

  constructor(config: PaymentClientConfig) {
    this.config = {
      timeout: 30000,
      retry: {
        maxAttempts: 3,
        baseDelay: 1000,
      },
      ...config,
    } as Required<PaymentClientConfig>;
  }

  /**
   * Make a payment request
   */
  async request(request: PaymentRequest): Promise<PaymentResult> {
    try {
      // If payment requirements are explicitly provided, use them directly
      if (request.requirements) {
        const payload = await this.createPaymentPayload(request.requirements);
        return await this.makePaymentRequest(request, payload);
      }

      // Step 1: Make initial request to check if payment is required
      const initialResult = await this.makeInitialRequest(request);

      // If request succeeded (200), return the result directly (free resource)
      if (initialResult.success && initialResult.statusCode === 200) {
        return initialResult;
      }

      // If payment required (402), parse requirements and proceed with payment
      if (initialResult.statusCode === 402) {
        const requirements = await this.parsePaymentRequirements(initialResult);
        const payload = await this.createPaymentPayload(requirements);
        return await this.makePaymentRequest(request, payload);
      }

      // Other error responses
      return initialResult;
    } catch (error) {
      const finAIError = createFinAIError(error, ERROR_CODES.UNEXPECTED_ERROR);

      return {
        success: false,
        error: finAIError.message,
        txHash: '',
        statusCode: 500,
      };
    }
  }

  /**
   * Make initial request to check if payment is required
   */
  private async makeInitialRequest(request: PaymentRequest): Promise<PaymentResult> {
    const url = `${request.serverUrl}${request.resource}`;

    const fetchOptions: RequestInit = {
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
      const headers = Object.fromEntries(response.headers.entries());

      if (response.ok) {
        // Free resource - return data directly
        const data = await response.json().catch(() => null);
        return {
          success: true,
          data,
          txHash: '',
          headers,
          statusCode: response.status,
        };
      } else if (response.status === 402) {
        // Payment required - return response for parsing
        console.log('🔍 Received 402 response, parsing payment requirements...');
        const paymentResponse = await response.json().catch((err) => {
          console.error('❌ Failed to parse 402 response JSON:', err);
          return null;
        });
        console.log('📄 Payment response:', paymentResponse);
        return {
          success: false,
          error: 'Payment required',
          txHash: '',
          headers,
          statusCode: response.status,
          data: paymentResponse, // Include payment response data for parsing
        };
      } else {
        // Other errors
        const errorText = await response.text().catch(() => 'Unknown error');
        return {
          success: false,
          error: errorText,
          txHash: '',
          headers,
          statusCode: response.status,
        };
      }
    } catch (error) {
      throw createFinAIError(
        error,
        ERROR_CODES.NETWORK_UNAVAILABLE,
        { metadata: { url, method: request.method } }
      );
    }
  }

  /**
   * Parse payment requirements from 402 response
   */
  private async parsePaymentRequirements(result: PaymentResult): Promise<PaymentRequirements> {
    console.log('🔍 Parsing payment requirements from result:', result);
    const paymentResponse = result.data;
    console.log('📄 Payment response data:', paymentResponse);

    if (!paymentResponse || !paymentResponse.x402Version || !paymentResponse.accepts) {
      console.error('❌ Invalid payment response structure:', {
        hasResponse: !!paymentResponse,
        hasVersion: !!(paymentResponse && paymentResponse.x402Version),
        hasAccepts: !!(paymentResponse && paymentResponse.accepts)
      });
      throw new Error('Invalid payment required response structure');
    }

    // For now, select the first payment requirement
    // In practice, you'd want to select based on user preferences
    const requirements = paymentResponse.accepts[0];
    console.log('🎯 Selected requirements:', requirements);

    if (!requirements) {
      throw new Error('No payment requirements available');
    }

    return requirements;
  }

  /**
   * Create payment payload for requirements
   */
  private async createPaymentPayload(requirements: PaymentRequirements): Promise<PaymentPayload> {
    console.log('🔧 Creating payment payload for requirements:', requirements);

    if (!this.config.signer) {
      throw createFinAIError(
        new Error('No signer configured for payment client'),
        ERROR_CODES.AUTHORIZATION_DENIED,
        { metadata: { requirements } }
      );
    }

    // Get payment scheme handler
    console.log('🔍 Looking for scheme handler for:', requirements.scheme);
    console.log('📋 Available schemes:', this.config.schemeRegistry.getAllSchemes(true));

    const schemeHandler = this.config.schemeRegistry.getSchemeHandler(requirements.scheme);
    console.log('🎯 Found scheme handler:', !!schemeHandler, schemeHandler?.scheme);

    if (!schemeHandler) {
      throw createFinAIError(
        new Error(`Payment scheme ${requirements.scheme} not supported`),
        ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED,
        { metadata: { requirements } }
      );
    }

    // Create payload using scheme handler
    if (schemeHandler.createPayload) {
      const payload = await schemeHandler.createPayload(
        requirements,
        this.config.signer
      );

      return payload;
    } else {
      throw createFinAIError(
        new Error(`Payment scheme ${requirements.scheme} does not support payload creation`),
        ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED,
        { metadata: { requirements } }
      );
    }
  }

  /**
   * Make payment request with X-PAYMENT header
   */
  private async makePaymentRequest(
    request: PaymentRequest,
    payload: PaymentPayload
  ): Promise<PaymentResult> {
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

    console.log('🔍 [PaymentClient] Sending request with X-PAYMENT header');
    console.log('🔍 [PaymentClient] Payload:', payload);
    console.log('🔍 [PaymentClient] Payload JSON:', payloadJson);
    console.log('🔍 [PaymentClient] Payload Base64:', payloadBase64);
    console.log('🔍 [PaymentClient] Request URL:', url);

    const fetchOptions: RequestInit = {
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
          const paymentResponse: any = JSON.parse(
            Buffer.from(paymentResponseHeader, 'base64').toString()
          );
          txHash = paymentResponse.txHash || '';
        } catch (error) {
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
      } else {
        const errorText = await response.text().catch(() => 'Unknown error');

        return {
          success: false,
          error: errorText,
          txHash,
          headers: Object.fromEntries(response.headers.entries()),
          statusCode: response.status,
        };
      }
    } catch (error) {
      throw createFinAIError(
        error,
        ERROR_CODES.NETWORK_UNAVAILABLE,
        { metadata: { url, method: request.method } }
      );
    }
  }

  /**
   * Set default signer
   */
  setSigner(signer: Signer): void {
    this.config.signer = signer;
  }

  /**
   * Get token manager
   */
  getTokenManager(): TokenManager | undefined {
    return this.config.tokenManager;
  }

  /**
   * Get scheme registry
   */
  getSchemeRegistry(): PaymentSchemeRegistry {
    return this.config.schemeRegistry;
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<PaymentClientConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}
