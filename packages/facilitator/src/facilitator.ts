/**
 * FinAI Facilitator Service
 *
 * Core facilitator service for payment verification and settlement.
 */

import {
  PaymentPayload,
  PaymentRequirements,
  VerifyResult,
  SettleResult,
  X402_VERSION,
  createFinAIError,
  ERROR_CODES,
  FinAIError
} from '@finai/core';
import {
  ChainClient,
  ConnectionPoolManager,
  ChainConnectionPool
} from '@finai/chains';
import {
  PaymentSchemeRegistry,
  PaymentSchemeHandler
} from '@finai/schemes';
import { FacilitatorConfigManager } from './config-manager';

/**
 * Simple LRU Cache for payment verification results
 */
class PaymentCache {
  private cache = new Map<string, { value: any; expiry: number; }>();
  private maxSize: number;

  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
  }

  private generateKey(payload: PaymentPayload, requirements: PaymentRequirements): string {
    // Handle different payload formats safely
    const auth = payload.payload.authorization || payload.payload;
    const from = auth.from || 'unknown';
    const to = auth.to || requirements.payTo || 'unknown';
    const value = auth.value || 'unknown';

    return `${payload.scheme}:${payload.network}:${from}:${to}:${value}:${requirements.asset}`;
  }

  set(payload: PaymentPayload, requirements: PaymentRequirements, result: VerifyResult, ttlMs: number): void {
    if (this.cache.size >= this.maxSize) {
      // Remove oldest entry (simple FIFO eviction)
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    const key = this.generateKey(payload, requirements);
    this.cache.set(key, {
      value: result,
      expiry: Date.now() + ttlMs,
    });
  }

  get(payload: PaymentPayload, requirements: PaymentRequirements): VerifyResult | null {
    const key = this.generateKey(payload, requirements);
    const entry = this.cache.get(key);

    if (!entry) return null;

    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

export interface NetworkConfig {
  /** Network identifier */
  id: string;

  /** Network name */
  name: string;

  /** Chain type (evm, svm) */
  type: 'evm' | 'svm';

  /** RPC endpoints */
  rpcUrls: string[];

  /** Block explorer URL */
  explorerUrl?: string;

  /** Native currency */
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };

  /** Chain ID (for EVM) */
  chainId?: number;

  /** Genesis hash (for SVM) */
  genesisHash?: string;

  /** Block time in seconds */
  blockTime: number;

  /** Required confirmations for settlement */
  requiredConfirmations: number;

  /** Gas estimation settings */
  gasSettings?: {
    gasLimitMultiplier: number;
    gasPriceMultiplier: number;
    maxGasPrice?: bigint;
  };
}

export interface SchemeConfig {
  /** Scheme identifier */
  id: string;

  /** Scheme name */
  name: string;

  /** Supported networks */
  supportedNetworks: string[];

  /** Capabilities */
  capabilities: ('verification' | 'settlement')[];

  /** Priority (higher = preferred) */
  priority: number;

  /** Configuration options */
  options?: Record<string, any>;
}

export interface FacilitatorConfig {
  /** Supported networks */
  supportedNetworks: string[];

  /** Supported schemes */
  supportedSchemes: string[];

  /** Supported networks configuration */
  networks: NetworkConfig[];

  /** Supported schemes configuration */
  schemes: SchemeConfig[];

  /** Connection pool configuration */
  connectionPool: {
    minConnections: number;
    maxConnections: number;
    idleTimeout: number;
    acquireTimeout: number;
    healthCheckInterval: number;
  };

  /** Settlement configuration */
  settlement: {
    defaultConfirmations: number;
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
  };

  /** Performance configuration */
  performance: {
    maxConcurrentRequests: number;
    requestQueueSize: number;
    cacheEnabled: boolean;
    cacheTTL: number;
  };

  /** Monitoring configuration */
  monitoring: {
    metricsEnabled: boolean;
    healthCheckInterval: number;
    logLevel: 'debug' | 'info' | 'warn' | 'error';
  };
}

export class FacilitatorService {
  private connectionPools: ConnectionPoolManager;
  private schemeRegistry: PaymentSchemeRegistry;
  private configManager: FacilitatorConfigManager;
  private clientFactories = new Map<string, () => Promise<ChainClient>>();
  private networkConfigs = new Map<string, NetworkConfig>();
  private schemeConfigs = new Map<string, SchemeConfig>();
  private paymentCache: PaymentCache;
  private activeRequests = 0;
  private requestQueue: Array<() => void> = [];
  private metrics: {
    requestsTotal: number;
    requestsByNetwork: Map<string, number>;
    requestsByScheme: Map<string, number>;
    errorsTotal: number;
    averageResponseTime: number;
    uptime: number;
  };

  constructor(
    config: FacilitatorConfig,
    schemeRegistry: PaymentSchemeRegistry,
    configFile?: string
  ) {
    this.schemeRegistry = schemeRegistry;
    this.connectionPools = new ConnectionPoolManager(config.connectionPool);

    // Initialize configuration manager
    this.configManager = new FacilitatorConfigManager(config, configFile);

    // Store initial config for compatibility
    this.config = config;

    // Setup config change listeners
    this.setupConfigListeners();

    // Initialize network and scheme configs
    this.initializeConfigs();

    // Initialize payment cache
    this.paymentCache = new PaymentCache(1000); // Max 1000 cached entries

    // Initialize metrics
    this.initializeMetrics();

    // Start metrics collection if enabled
    if (config.monitoring.metricsEnabled) {
      this.startMetricsCollection();
    }
  }

  /**
   * Setup configuration change listeners
   */
  private setupConfigListeners(): void {
    this.configManager.on('configUpdate', (event) => {
      console.log(`Configuration updated: ${event.type} - ${event.key}`);

      // Re-initialize configs when networks or schemes change
      if (event.type.includes('network') || event.type.includes('scheme')) {
        this.initializeConfigs();
      }

      // Handle performance config changes
      if (event.type === 'performance_updated') {
        this.handlePerformanceConfigUpdate(event.newValue);
      }

      // Handle settlement config changes
      if (event.type === 'settlement_updated') {
        this.handleSettlementConfigUpdate(event.newValue);
      }
    });
  }

  /**
   * Handle performance configuration updates
   */
  private handlePerformanceConfigUpdate(newConfig: FacilitatorConfig['performance']): void {
    // Adjust connection pool sizes based on new performance settings
    if (newConfig.maxConcurrentRequests) {
      console.log(`Adjusting connection pools for max concurrent requests: ${newConfig.maxConcurrentRequests}`);
      // Implementation would adjust pool configurations
    }
  }

  /**
   * Handle settlement configuration updates
   */
  private handleSettlementConfigUpdate(newConfig: FacilitatorConfig['settlement']): void {
    console.log(`Settlement configuration updated: timeout=${newConfig.timeout}, retries=${newConfig.retryAttempts}`);
    // Configuration is automatically used in settlement operations
  }

  /**
   * Initialize network and scheme configurations
   */
  private initializeConfigs(): void {
    // Initialize network configs
    for (const network of this.config.networks) {
      this.networkConfigs.set(network.id, network);
    }

    // Initialize scheme configs
    for (const scheme of this.config.schemes) {
      this.schemeConfigs.set(scheme.id, scheme);
    }
  }

  /**
   * Initialize metrics tracking
   */
  private initializeMetrics(): void {
    this.metrics = {
      requestsTotal: 0,
      requestsByNetwork: new Map(),
      requestsByScheme: new Map(),
      errorsTotal: 0,
      averageResponseTime: 0,
      uptime: Date.now(),
    };
  }

  /**
   * Start metrics collection
   */
  private startMetricsCollection(): void {
    setInterval(() => {
      this.collectMetrics();
    }, 60000); // Every minute
  }

  /**
   * Collect current metrics
   */
  private collectMetrics(): void {
    // This would integrate with a metrics system like Prometheus
    // For now, we just update internal metrics
    console.log('Metrics collected:', {
      ...this.metrics,
      memoryUsage: process.memoryUsage(),
      uptime: Date.now() - this.metrics.uptime,
    });
  }

  /**
   * Register a chain client factory
   */
  registerChain(
    chainId: string,
    clientFactory: () => Promise<ChainClient>
  ): void {
    this.clientFactories.set(chainId, clientFactory);
  }

  /**
   * Verify a payment with enhanced monitoring and routing
   */
  async verifyPayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<VerifyResult> {
    return this.executeWithConcurrencyControl(async () => {
      const startTime = Date.now();
      const networkId = requirements.network;
      const schemeId = requirements.scheme;

      try {
        // Update metrics
        this.metrics.requestsTotal++;
        this.metrics.requestsByNetwork.set(
          networkId,
          (this.metrics.requestsByNetwork.get(networkId) || 0) + 1
        );
        this.metrics.requestsByScheme.set(
          schemeId,
          (this.metrics.requestsByScheme.get(schemeId) || 0) + 1
        );

        // Check cache if enabled
        if (this.config.performance.cacheEnabled) {
          const cachedResult = this.paymentCache.get(payload, requirements);
          if (cachedResult) {
            // Update response time metrics for cached response
            const responseTime = Date.now() - startTime;
            this.metrics.averageResponseTime =
              (this.metrics.averageResponseTime + responseTime) / 2;
            return cachedResult;
          }
        }

        // Validate request with enhanced checks
        this.validatePaymentRequest(payload, requirements);

        // Get optimal chain client
        const client = await this.getOptimalChainClient(requirements.network);

        // Get payment scheme handler with fallback
        const schemeHandler = this.getOptimalSchemeHandler(requirements.scheme, requirements.network);
        if (!schemeHandler) {
          return {
            isValid: false,
            invalidReason: 'invalid_scheme'
          };
        }

        // Verify payment with timeout
        const result = await this.withTimeout(
          schemeHandler.verify(payload.payload, requirements, client),
          this.config.settlement.timeout
        );

        // Cache successful verification results
        if (this.config.performance.cacheEnabled && result.isValid) {
          const ttlMs = this.config.performance.cacheTTL * 1000; // Convert seconds to milliseconds
          this.paymentCache.set(payload, requirements, result, ttlMs);
        }

        // Update response time metrics
        const responseTime = Date.now() - startTime;
        this.metrics.averageResponseTime =
          (this.metrics.averageResponseTime + responseTime) / 2;

        return result;
      } catch (error) {
        this.metrics.errorsTotal++;
        console.error('Payment verification error:', error);

        const responseTime = Date.now() - startTime;
        this.metrics.averageResponseTime =
          (this.metrics.averageResponseTime + responseTime) / 2;

        // Map error to x402 error enum
        const invalidReason = this.mapErrorToEnum(error) as VerifyResult['invalidReason'];

        return {
          isValid: false,
          invalidReason
        };
      }
    });
  }

  /**
   * Settle a payment
   */
  async settlePayment(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<SettleResult> {
    try {
      // Validate request
      this.validatePaymentRequest(payload, requirements);

      // Get chain client
      const client = await this.getChainClient(requirements.network);

      // Get payment scheme handler
      const schemeHandler = this.schemeRegistry.getSchemeHandler(requirements.scheme);
      if (!schemeHandler) {
        return {
          success: false,
          errorReason: 'invalid_scheme',
          transaction: '',
          network: requirements.network
        };
      }

      // Check if scheme supports settlement
      if (!schemeHandler.capabilities.includes('settlement')) {
        return {
          success: false,
          errorReason: 'invalid_scheme',
          transaction: '',
          network: requirements.network
        };
      }

      // Settle payment
      const result = await schemeHandler.settle(
        payload.payload,
        requirements,
        client,
        // For settlement, we need a signer (wallet client)
        // This would be configured per chain
        undefined as any // TODO: Implement signer management
      );

      // Ensure result conforms to x402 format
      if (result.success) {
        return {
          success: true,
          transaction: result.transaction || result.txHash || '',
          network: result.network || result.networkId || requirements.network,
          payer: result.payer
        };
      } else {
        return {
          success: false,
          errorReason: this.mapErrorToEnum(result.errorReason || result.error || 'internal_error'),
          transaction: '',
          network: requirements.network
        };
      }
    } catch (error) {
      console.error('Payment settlement error:', error);

      // Map error to x402 error enum
      const errorReason = this.mapErrorToEnum(error) as SettleResult['errorReason'];

      return {
        success: false,
        errorReason,
        transaction: '',
        network: requirements.network
      };
    }
  }


  /**
   * Get supported payment kinds (x402 protocol compliant)
   */
  getSupportedKinds(): { kinds: Array<{ x402Version: number; scheme: string; network: string }> } {
    const kinds: Array<{
      x402Version: number;
      scheme: string;
      network: string;
    }> = [];

    // Generate supported kinds based on registered schemes and networks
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

  /**
   * Get network-specific information
   */
  getNetworkInfo(networkId: string): NetworkConfig | null {
    return this.networkConfigs.get(networkId) || null;
  }

  /**
   * Get scheme-specific information
   */
  getSchemeInfo(schemeId: string): SchemeConfig | null {
    return this.schemeConfigs.get(schemeId) || null;
  }

  /**
   * Get current metrics
   */
  getMetrics(): typeof this.metrics {
    return {
      ...this.metrics,
      uptime: Date.now() - this.metrics.uptime,
    };
  }

  /**
   * Get health status for all networks
   */
  async getHealthStatus(): Promise<Record<string, any>> {
    const healthStatus: Record<string, any> = {};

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
      } catch (error) {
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

  /**
   * Update configuration at runtime
   */
  async updateConfig(updates: Partial<FacilitatorConfig>): Promise<{ success: boolean; errors?: string[]; warnings?: string[] }> {
    try {
      const result = await this.configManager.updateConfig(updates);
      return {
        success: result.isValid,
        errors: result.errors,
        warnings: result.warnings,
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error.message : 'Configuration update failed'],
      };
    }
  }

  /**
   * Update network configuration
   */
  async updateNetwork(networkId: string, config: Partial<NetworkConfig>): Promise<{ success: boolean; errors?: string[] }> {
    try {
      const result = await this.configManager.updateNetwork(networkId, config);
      return {
        success: result.isValid,
        errors: result.errors,
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error.message : 'Network update failed'],
      };
    }
  }

  /**
   * Update scheme configuration
   */
  async updateScheme(schemeId: string, config: Partial<SchemeConfig>): Promise<{ success: boolean; errors?: string[] }> {
    try {
      const result = await this.configManager.updateScheme(schemeId, config);
      return {
        success: result.isValid,
        errors: result.errors,
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error.message : 'Scheme update failed'],
      };
    }
  }

  /**
   * Save current configuration to file
   */
  async saveConfig(filePath?: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.configManager.saveToFile(filePath);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to save configuration',
      };
    }
  }

  /**
   * Load configuration from file
   */
  async loadConfig(filePath?: string): Promise<{ success: boolean; errors?: string[]; warnings?: string[] }> {
    try {
      const result = await this.configManager.loadFromFile(filePath);
      return {
        success: result.isValid,
        errors: result.errors,
        warnings: result.warnings,
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error.message : 'Failed to load configuration'],
      };
    }
  }

  /**
   * Get configuration manager for advanced operations
   */
  getConfigManager(): FacilitatorConfigManager {
    return this.configManager;
  }

  /**
   * Validate payment request
   */
  private validatePaymentRequest(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): void {
    // Check x402 version
    if (payload.x402Version !== X402_VERSION) {
      throw createFinAIError(
        new Error(`Unsupported x402 version: ${payload.x402Version}`),
        ERROR_CODES.PROTOCOL_VERSION_MISMATCH
      );
    }

    // Check network support
    if (!this.config.supportedNetworks.includes(payload.network)) {
      throw createFinAIError(
        new Error(`Unsupported network: ${payload.network}`),
        ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED
      );
    }

    // Check scheme support
    if (!this.config.supportedSchemes.includes(payload.scheme)) {
      throw createFinAIError(
        new Error(`Unsupported scheme: ${payload.scheme}`),
        ERROR_CODES.PROTOCOL_SCHEME_NOT_SUPPORTED
      );
    }

    // Validate payload matches requirements
    if (payload.scheme !== requirements.scheme || payload.network !== requirements.network) {
      throw createFinAIError(
        new Error('Payment payload does not match requirements'),
        ERROR_CODES.PROTOCOL_INVALID_PAYLOAD
      );
    }
  }

  /**
   * Get optimal chain client with load balancing
   */
  private async getOptimalChainClient(chainId: string): Promise<ChainClient> {
    const factory = this.clientFactories.get(chainId);
    if (!factory) {
      throw createFinAIError(
        new Error(`No client factory registered for chain: ${chainId}`),
        ERROR_CODES.CHAIN_CONNECTION_FAILED
      );
    }

    // Get pool with load balancing consideration
    const pool = this.connectionPools.getPool(chainId, factory);

    // For now, just return from pool - could be enhanced with load balancing
    return pool.borrow();
  }

  /**
   * Get optimal scheme handler with fallback support
   */
  private getOptimalSchemeHandler(schemeId: string, networkId: string): PaymentSchemeHandler | null {
    // Try exact match first
    let handler = this.schemeRegistry.getSchemeHandler(schemeId);
    if (handler && this.isSchemeSupportedOnNetwork(schemeId, networkId)) {
      return handler;
    }

    // Try fallback schemes based on priority
    const schemeConfig = this.schemeConfigs.get(schemeId);
    if (!schemeConfig) return null;

    // Find alternative schemes that support this network
    for (const [altSchemeId, altConfig] of this.schemeConfigs) {
      if (altSchemeId !== schemeId &&
          altConfig.supportedNetworks.includes(networkId) &&
          altConfig.capabilities.includes('verification')) {
        handler = this.schemeRegistry.getSchemeHandler(altSchemeId);
        if (handler) return handler;
      }
    }

    return null;
  }

  /**
   * Check if scheme is supported on network
   */
  private isSchemeSupportedOnNetwork(schemeId: string, networkId: string): boolean {
    const schemeConfig = this.schemeConfigs.get(schemeId);
    return schemeConfig ? schemeConfig.supportedNetworks.includes(networkId) : false;
  }

  /**
   * Execute operation with concurrency control
   */
  private async executeWithConcurrencyControl<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const execute = async () => {
        this.activeRequests++;
        try {
          const result = await operation();
          resolve(result);
        } catch (error) {
          reject(error);
        } finally {
          this.activeRequests--;
          this.processQueue();
        }
      };

      if (this.activeRequests < this.config.performance.maxConcurrentRequests) {
        execute();
      } else {
        // Queue the request
        this.requestQueue.push(execute);

        // Check if queue is too full
        if (this.requestQueue.length > this.config.performance.requestQueueSize) {
          reject(new Error('Request queue is full'));
        }
      }
    });
  }

  /**
   * Process queued requests
   */
  private processQueue(): void {
    if (this.requestQueue.length > 0 &&
        this.activeRequests < this.config.performance.maxConcurrentRequests) {
      const nextRequest = this.requestQueue.shift();
      if (nextRequest) {
        nextRequest();
      }
    }
  }

  /**
   * Execute operation with timeout
   */
  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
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

  /**
   * Get chain client from pool (legacy method)
   */
  private async getChainClient(chainId: string): Promise<ChainClient> {
    return this.getOptimalChainClient(chainId);
  }

  /**
   * Return chain client to pool
   */
  async returnChainClient(chainId: string, client: ChainClient): Promise<void> {
    const pool = this.connectionPools.getPool(chainId, () => Promise.resolve(client));
    pool.return(client);
  }

  /**
   * Get connection pool statistics
   */
  getPoolStats(): Record<string, any> {
    return this.connectionPools.getAllStats();
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      // Check if we have any supported chains
      if (this.clientFactories.size === 0) {
        return false;
      }

      // Check connection pools health
      const healthResults = await this.connectionPools.checkAllHealth();

      // Return true if at least one pool is healthy
      return Object.values(healthResults).some(result => result.status === 'pass');
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }

  /**
   * Map error to x402 compliant error code
   */
  private mapErrorToEnum(error: string | Error): string {
    if (error instanceof Error) {
      error = error.message;
    }

    const message = error.toLowerCase();

    // Exact EVM payload authorization errors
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

    // Exact permit EVM payload errors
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

    // SVM payload errors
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

    // SVM settlement errors
    if (message.includes('block height exceeded')) {
      return 'settle_exact_svm_block_height_exceeded';
    }
    if (message.includes('confirmation timed out')) {
      return 'settle_exact_svm_transaction_confirmation_timed_out';
    }

    // General errors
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

    // Unexpected errors
    if (message.includes('verify') && message.includes('error')) {
      return 'unexpected_verify_error';
    }
    if (message.includes('settle') && message.includes('error')) {
      return 'unexpected_settle_error';
    }

    // Default fallback
    return 'internal_error';
  }

  /**
   * Close all connections
   */
  async close(): Promise<void> {
    await this.connectionPools.closeAll();
  }
}
