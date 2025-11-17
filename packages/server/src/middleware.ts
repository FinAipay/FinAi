/**
 * FinAI Payment Middleware Core
 *
 * Core payment middleware logic for x402 protocol.
 */

import {
  PaymentRequirements,
  PaymentPayload,
  X402_VERSION,
  ApiResponse,
  createFinAIError,
  ERROR_CODES,
  FinAIError
} from '@finai/core';
import { getAddress } from 'viem';
import {
  PaymentMiddlewareConfig,
  PaymentContext,
  RoutePaymentConfig,
  PaymentRequiredResponse,
  PaymentErrorResponse,
  FacilitatorClient,
  PaymentCache,
  RateLimitStore,
  PaymentHandler,
  PaymentRequirementGenerator,
  CacheEntry
} from './types';
import { PaymentCache as CacheImpl } from './cache';
import { generateRequestId } from './utils';

// Network to chain ID mapping (consistent with x402)
const NETWORK_CHAIN_IDS: Record<string, number> = {
  'ethereum': 1,
  'sepolia': 11155111,
  'bsc': 56,
  'bsc-testnet': 97,
  'polygon': 137,
  'polygon-amoy': 80002,
  'arbitrum': 42161,
  'base': 8453,
  'base-sepolia': 84532,
  'optimism': 10,
  'avalanche': 43114,
  'avalanche-fuji': 43113,
  'iotex': 4689,
  'scroll': 534352,
  'sei': 1329,
  'sei-testnet': 1328,
};

// Chain ID to EIP712 configuration mapping (consistent with x402)
const CHAIN_EIP712_CONFIG: Record<number, { name: string; version: string }> = {
  1: { name: 'USD Coin', version: '2' },
  56: { name: 'USD Coin', version: '2' },
  97: { name: 'Test USDC', version: '1' }, // BSC Testnet uses "Test USDC" v1 (matches original x402)
  137: { name: 'USD Coin', version: '2' },
  80002: { name: 'USDC', version: '2' },
  42161: { name: 'USD Coin', version: '2' },
  8453: { name: 'USD Coin', version: '2' },
  84532: { name: 'USDC', version: '2' }, // base-sepolia uses "USDC"
  10: { name: 'USD Coin', version: '2' },
  43113: { name: 'USD Coin', version: '2' },
  43114: { name: 'USD Coin', version: '2' },
  4689: { name: 'Bridged USDC', version: '2' },
  11155111: { name: 'USD Coin', version: '2' },
  534352: { name: 'USDC', version: '2' },
  1328: { name: 'USDC', version: '2' },
  1329: { name: 'USDC', version: '2' },
};

export class PaymentMiddleware {
  private config: PaymentMiddlewareConfig;
  private facilitatorClient?: FacilitatorClient;
  private cache?: PaymentCache;
  private rateLimitStore?: RateLimitStore;
  private handlers: PaymentHandler[] = [];
  protected eventListeners: { [event: string]: Function[] } = {};

  constructor(
    config: PaymentMiddlewareConfig,
    facilitatorClient?: FacilitatorClient,
    cache?: CacheImpl,
    rateLimitStore?: RateLimitStore
  ) {
    this.config = config;
    this.facilitatorClient = facilitatorClient;

    // Initialize cache if enabled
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

  /**
   * Add payment handler
   */
  use(handler: PaymentHandler): void {
    this.handlers.push(handler);
  }

  /**
   * Create payment handler for route
   */
  createPaymentHandler(
    routeConfig: RoutePaymentConfig,
    requirementGenerator?: PaymentRequirementGenerator
  ): PaymentHandler {
    return async (context: PaymentContext, next: () => Promise<any>) => {
      // Check rate limiting
      if (this.config.rateLimit?.enabled && this.rateLimitStore) {
        const isLimited = await this.checkRateLimit(context);
        if (isLimited) {
          throw createFinAIError(
            new Error('Rate limit exceeded'),
            ERROR_CODES.RATE_LIMIT_EXCEEDED,
            { clientIp: context.clientIp }
          );
        }
      }

      // Check for X-PAYMENT header
      const paymentHeader = context.headers['x-payment'];
      if (!paymentHeader) {
        // No payment header, return 402 Payment Required
        const requirements = await this.generateRequirements(context, routeConfig, requirementGenerator);
        context.paymentRequirements = requirements;
        throw this.createPaymentRequiredError(requirements);
      }

      try {
        console.log('🔍 [PaymentMiddleware] Processing X-PAYMENT header');

        // Generate payment requirements first (needed for validation and verification)
        const requirements = await this.generateRequirements(context, routeConfig, requirementGenerator);
        context.paymentRequirements = requirements;
        console.log('✅ [PaymentMiddleware] Generated requirements:', requirements);

        // Parse payment payload
        const paymentPayload = this.parsePaymentPayload(paymentHeader);
        context.paymentPayload = paymentPayload;
        console.log('✅ [PaymentMiddleware] Parsed payment payload:', paymentPayload);

        // Validate payment payload
        await this.validatePaymentPayload(paymentPayload, context);
        console.log('✅ [PaymentMiddleware] Validated payment payload');

        // Verify payment
        const verificationResult = await this.verifyPayment(paymentPayload, context.paymentRequirements!);
        context.verificationResult = verificationResult;

        if (!verificationResult.isValid) {
          throw createFinAIError(
            new Error(`Payment verification failed: ${verificationResult.invalidReason}`),
            ERROR_CODES.PROTOCOL_INVALID_SIGNATURE,
            { invalidReason: verificationResult.invalidReason }
          );
        }

        console.log('✅ [PaymentMiddleware] Verification passed, proceeding with payment processing');

        // Execute handlers
        console.log('🔍 [PaymentMiddleware] Executing handlers...');
        for (const handler of this.handlers) {
          console.log('🔍 [PaymentMiddleware] Executing handler...');
          await handler(context, async () => {});
          console.log('✅ [PaymentMiddleware] Handler executed');
        }
        console.log('✅ [PaymentMiddleware] All handlers executed');

        // Settle payment
        console.log('🔍 [PaymentMiddleware] Settling payment...');
        const settlementResult = await this.settlePayment(paymentPayload, context.paymentRequirements!);
        context.settlementResult = settlementResult;
        console.log('🔍 [PaymentMiddleware] Settlement result:', settlementResult);

        if (!settlementResult.success) {
          throw createFinAIError(
            new Error(`Payment settlement failed: ${settlementResult.error}`),
            ERROR_CODES.CHAIN_TRANSACTION_FAILED,
            { settlementError: settlementResult.error }
          );
        }

        // Create settlement response header
        const settlementHeader = this.createSettlementHeader(settlementResult);

        // Execute the actual route handler
        console.log('🔍 [PaymentMiddleware] Executing route handler...');
        await next();
        console.log('✅ [PaymentMiddleware] Route handler executed successfully');

        // Return settlement header for Express middleware to set
        return {
          headers: {
            'x-payment-response': settlementHeader
          }
        };
      } catch (error) {
        // Handle payment errors
        if (error instanceof FinAIError) {
          throw error;
        }
        throw createFinAIError(
          error as Error,
          ERROR_CODES.UNEXPECTED_ERROR,
          { context }
        );
      }
    };
  }

  /**
   * Generate payment requirements
   */
  private async generateRequirements(
    context: PaymentContext,
    routeConfig: RoutePaymentConfig,
    generator?: PaymentRequirementGenerator
  ): Promise<PaymentRequirements[]> {
    if (generator) {
      const result = await generator(context, routeConfig);
      return Array.isArray(result) ? result : [result];
    }

    // Generate full resource URL as required by x402 spec (5.1.2)
    // If routeConfig has a resource URL, use it; otherwise construct from context
    const resource = routeConfig.resource || this.constructResourceUrl(context);

    // Get network and asset info
    const network = routeConfig.networks?.[0] || 'ethereum';
    const asset = routeConfig.asset;
    const recipient = routeConfig.recipient;

    console.log('🔍 [generateRequirements] Input:', {
      network,
      asset,
      recipient,
      customRequirements: routeConfig.customRequirements
    });

    // Validate required fields
    if (!asset) {
      throw createFinAIError(
        new Error('Asset address is required'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    if (!recipient) {
      throw createFinAIError(
        new Error('Recipient address is required'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    // Normalize addresses to checksum format
    let payTo: string;
    let assetAddress: string;

    try {
      payTo = getAddress(recipient);
      assetAddress = getAddress(asset);
      console.log('✅ [generateRequirements] Normalized addresses:', { payTo, assetAddress });
    } catch (error) {
      console.error('❌ [generateRequirements] Address normalization failed:', error);
      throw createFinAIError(
        error as Error,
        ERROR_CODES.VALIDATION_FAILED,
        { asset, recipient }
      );
    }

    // Generate EIP712 extra info (consistent with x402)
    const chainId = NETWORK_CHAIN_IDS[network] || 1;
    const defaultEip712 = CHAIN_EIP712_CONFIG[chainId] || { name: 'USD Coin', version: '2' };

    // Build extra field with proper EIP712 domain info
    const eip712Extra = {
      name: defaultEip712.name,
      version: defaultEip712.version,
      // Allow additional custom requirements to be merged (but don't override core EIP712 fields)
      ...(routeConfig.customRequirements || {}),
    };

    console.log('✅ [generateRequirements] Network:', network, 'Chain ID:', chainId);
    console.log('✅ [generateRequirements] EIP712 extra:', eip712Extra);
    console.log('✅ [generateRequirements] Default EIP712 for chain:', defaultEip712);
    console.log('✅ [generateRequirements] routeConfig.customRequirements:', routeConfig.customRequirements);
    console.log('✅ [generateRequirements] routeConfig.amount:', routeConfig.amount, 'type:', typeof routeConfig.amount);

    // Support both exact (EIP-3009) and exact-permit (EIP-2612) schemes
    const requirements: PaymentRequirements[] = [];

    // Add exact scheme (EIP-3009)
    const exactRequirement = {
      scheme: 'exact' as const,
      network,
      maxAmountRequired: routeConfig.amount,
      resource,
      description: routeConfig.description,
      mimeType: routeConfig.mimeType,
      payTo,
      maxTimeoutSeconds: routeConfig.maxTimeoutSeconds || 60,
      asset: assetAddress,
      ...(routeConfig.outputSchema && { outputSchema: routeConfig.outputSchema }),
      extra: eip712Extra,
    };
    console.log('✅ [generateRequirements] Exact requirement:', JSON.stringify(exactRequirement, null, 2));
    console.log('✅ [generateRequirements] Extra field:', JSON.stringify(eip712Extra, null, 2));
    requirements.push(exactRequirement);

    // Add exact-permit scheme (EIP-2612) if supported
    requirements.push({
      scheme: 'exact-permit',
      network,
      maxAmountRequired: routeConfig.amount,
      resource,
      description: routeConfig.description,
      mimeType: routeConfig.mimeType,
      payTo,
      maxTimeoutSeconds: routeConfig.maxTimeoutSeconds || 60,
      asset: assetAddress,
      ...(routeConfig.outputSchema && { outputSchema: routeConfig.outputSchema }),
      extra: {
        ...eip712Extra,
        ...(routeConfig.customRequirements || {}),
      },
    });

    return requirements;
  }

  /**
   * Construct full resource URL from context
   */
  private constructResourceUrl(context: PaymentContext): string {
    // Try to extract protocol and host from headers
    const protocol = context.headers['x-forwarded-proto'] || 'http';
    const host = context.headers['host'] || context.headers['x-forwarded-host'] || 'localhost';

    // Use originalUrl if available (includes query string), otherwise use path
    const path = context.headers['x-original-url'] || context.path || '/';

    // Construct full URL
    return `${protocol}://${host}${path}`;
  }

  /**
   * Parse X-PAYMENT header
   */
  private parsePaymentPayload(header: string): PaymentPayload {
    try {
      console.log('🔍 [PaymentMiddleware] Parsing X-PAYMENT header:', header);

      const jsonStr = Buffer.from(header, 'base64').toString('utf-8');
      console.log('🔍 [PaymentMiddleware] Decoded JSON string:', jsonStr);

      const payload = JSON.parse(jsonStr);
      console.log('🔍 [PaymentMiddleware] Parsed payload:', payload);

      // Basic validation
      if (!payload.x402Version || !payload.scheme || !payload.network || !payload.payload) {
        throw new Error('Invalid payment payload structure');
      }

      return payload;
    } catch (error) {
      throw createFinAIError(
        error as Error,
        ERROR_CODES.PROTOCOL_INVALID_PAYLOAD,
        { header }
      );
    }
  }

  /**
   * Validate payment payload
   */
  private async validatePaymentPayload(payload: PaymentPayload, context: PaymentContext): Promise<void> {
    // Check x402 version
    if (payload.x402Version !== X402_VERSION) {
      throw createFinAIError(
        new Error(`Unsupported x402 version: ${payload.x402Version}`),
        ERROR_CODES.PROTOCOL_VERSION_MISMATCH,
        { version: payload.x402Version }
      );
    }

    // Check network support
    if (this.config.supportedNetworks.length > 0 &&
        !this.config.supportedNetworks.includes(payload.network)) {
      throw createFinAIError(
        new Error(`Unsupported network: ${payload.network}`),
        ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED,
        { network: payload.network }
      );
    }

    // Validate against requirements if available
    if (context.paymentRequirements && context.paymentRequirements.length > 0) {
      const matchingReq = context.paymentRequirements.find(
        req => payload.scheme === req.scheme && payload.network === req.network
      );

      if (!matchingReq) {
        throw createFinAIError(
          new Error('Payment payload does not match any accepted requirements'),
          ERROR_CODES.PROTOCOL_INVALID_PAYLOAD,
          { payload, requirements: context.paymentRequirements }
        );
      }

      // Store the matching requirement for later use
      context.paymentRequirements = [matchingReq];
    }
  }

  /**
   * Verify payment with optimized caching
   */
  private async verifyPayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements[]
  ): Promise<any> {
    if (this.config.localMode) {
      // Local verification (not implemented in this phase)
      throw new Error('Local verification not implemented');
    }

    if (!this.facilitatorClient) {
      throw createFinAIError(
        new Error('No facilitator client configured'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    // Use the first requirement for verification (they should all be compatible)
    const requirement = requirements[0];

    // Check cache first using payment-specific cache key
    if (this.cache) {
      const cached = await this.cache.getPaymentResult(payload, requirement);
      if (cached) {
        return cached;
      }
    }

    // Remote verification via facilitator
    console.log('🔍 [PaymentMiddleware] Calling facilitator.verifyPayment');
    console.log('🔍 [PaymentMiddleware] Payload:', JSON.stringify(payload, null, 2));
    console.log('🔍 [PaymentMiddleware] Requirement:', JSON.stringify(requirement, null, 2));
    const response = await this.facilitatorClient.verifyPayment(payload, requirement);
    console.log('🔍 [PaymentMiddleware] Facilitator response:', response);

    if (!response.success) {
      this.emit('verification', { success: false, error: response.error });
      console.error('❌ [PaymentMiddleware] Verification failed:', response.error);
      throw createFinAIError(
        new Error(response.error || 'Verification failed'),
        ERROR_CODES.PROTOCOL_INVALID_SIGNATURE
      );
    }

    // Check if the verification result itself indicates failure
    if (!response.data.isValid) {
      this.emit('verification', { success: false, error: response.data.invalidReason });
      console.error('❌ [PaymentMiddleware] Verification failed:', response.data.invalidReason);
      throw createFinAIError(
        new Error(response.data.invalidReason || 'Verification failed'),
        ERROR_CODES.PROTOCOL_INVALID_SIGNATURE
      );
    }

    // Emit verification success event
    this.emit('verification', {
      success: true,
      isValid: response.data.isValid,
      payer: response.data.payer,
      network: requirement.network,
      amount: requirement.maxAmountRequired
    });

    // Cache result with adaptive TTL
    if (this.cache) {
      await this.cache.cachePaymentResult(payload, requirement, response.data, response.success);
    }

    return response.data;
  }

  /**
   * Settle payment
   */
  private async settlePayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements[]
  ): Promise<any> {
    if (!this.facilitatorClient) {
      throw createFinAIError(
        new Error('No facilitator client configured'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    // Use the first requirement for settlement (they should all be compatible)
    const requirement = requirements[0];
    const response = await this.facilitatorClient.settlePayment(payload, requirement);

    if (!response.success) {
      this.emit('settlement', { success: false, error: response.data?.errorReason });
      throw createFinAIError(
        new Error(response.data?.errorReason || 'Settlement failed'),
        ERROR_CODES.CHAIN_TRANSACTION_FAILED
      );
    }

    // Emit settlement success event
    this.emit('settlement', {
      success: true,
      transaction: response.data.transaction,
      network: response.data.network,
      payer: response.data.payer
    });

    return response.data;
  }

  /**
   * Check rate limiting
   */
  private async checkRateLimit(context: PaymentContext): Promise<boolean> {
    if (!this.rateLimitStore || !this.config.rateLimit) {
      return false;
    }

    const key = `${context.clientIp}:${context.path}`;
    return this.rateLimitStore.isLimited(
      key,
      this.config.rateLimit.maxRequests,
      this.config.rateLimit.windowMs
    );
  }

  /**
   * Create payment required error
   */
  private createPaymentRequiredError(requirements: PaymentRequirements[]): FinAIError {
    const response: PaymentRequiredResponse = {
      x402Version: X402_VERSION,
      error: 'X-PAYMENT header is required',
      accepts: requirements,
    };

    const error = new FinAIError(
      ERROR_CODES.PAYMENT_INSUFFICIENT_FUNDS,
      'Payment required',
      { requirements },
      true,
      402
    );

    // Attach response data
    (error as any).responseData = response;
    return error;
  }

  /**
   * Create settlement response header
   */
  private createSettlementHeader(settlementResult: any): string {
    const response = {
      success: settlementResult.success,
      txHash: settlementResult.txHash,
      networkId: settlementResult.networkId,
      timestamp: new Date().toISOString(),
    };

    return Buffer.from(JSON.stringify(response)).toString('base64');
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<PaymentMiddlewareConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): PaymentMiddlewareConfig {
    return { ...this.config };
  }

  /**
   * Event listener support
   */
  on(event: string, listener: Function): void {
    if (!this.eventListeners[event]) {
      this.eventListeners[event] = [];
    }
    this.eventListeners[event].push(listener);
  }

  /**
   * Emit event to listeners
   */
  protected emit(event: string, data: any): void {
    if (this.eventListeners[event]) {
      this.eventListeners[event].forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`Event listener error for ${event}:`, error);
        }
      });
    }
  }
}
