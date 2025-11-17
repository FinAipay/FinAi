import { PaymentPayload, PaymentRequirements, VerifyResult, SettleResult } from '@finai/core';
import { ChainClient } from '@finai/chains';
import { PaymentSchemeRegistry } from '@finai/schemes';
import { FacilitatorConfigManager } from './config-manager';
export interface NetworkConfig {
    id: string;
    name: string;
    type: 'evm' | 'svm';
    rpcUrls: string[];
    explorerUrl?: string;
    nativeCurrency: {
        name: string;
        symbol: string;
        decimals: number;
    };
    chainId?: number;
    genesisHash?: string;
    blockTime: number;
    requiredConfirmations: number;
    gasSettings?: {
        gasLimitMultiplier: number;
        gasPriceMultiplier: number;
        maxGasPrice?: bigint;
    };
}
export interface SchemeConfig {
    id: string;
    name: string;
    supportedNetworks: string[];
    capabilities: ('verification' | 'settlement')[];
    priority: number;
    options?: Record<string, any>;
}
export interface FacilitatorConfig {
    supportedNetworks: string[];
    supportedSchemes: string[];
    networks: NetworkConfig[];
    schemes: SchemeConfig[];
    connectionPool: {
        minConnections: number;
        maxConnections: number;
        idleTimeout: number;
        acquireTimeout: number;
        healthCheckInterval: number;
    };
    settlement: {
        defaultConfirmations: number;
        timeout: number;
        retryAttempts: number;
        retryDelay: number;
    };
    performance: {
        maxConcurrentRequests: number;
        requestQueueSize: number;
        cacheEnabled: boolean;
        cacheTTL: number;
    };
    monitoring: {
        metricsEnabled: boolean;
        healthCheckInterval: number;
        logLevel: 'debug' | 'info' | 'warn' | 'error';
    };
}
export declare class FacilitatorService {
    private connectionPools;
    private schemeRegistry;
    private configManager;
    private clientFactories;
    private networkConfigs;
    private schemeConfigs;
    private paymentCache;
    private activeRequests;
    private requestQueue;
    private metrics;
    constructor(config: FacilitatorConfig, schemeRegistry: PaymentSchemeRegistry, configFile?: string);
    private setupConfigListeners;
    private handlePerformanceConfigUpdate;
    private handleSettlementConfigUpdate;
    private initializeConfigs;
    private initializeMetrics;
    private startMetricsCollection;
    private collectMetrics;
    registerChain(chainId: string, clientFactory: () => Promise<ChainClient>): void;
    verifyPayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<VerifyResult>;
    settlePayment(payload: PaymentPayload, requirements: PaymentRequirements): Promise<SettleResult>;
    getSupportedKinds(): {
        kinds: Array<{
            x402Version: number;
            scheme: string;
            network: string;
        }>;
    };
    getNetworkInfo(networkId: string): NetworkConfig | null;
    getSchemeInfo(schemeId: string): SchemeConfig | null;
    getMetrics(): typeof this.metrics;
    getHealthStatus(): Promise<Record<string, any>>;
    updateConfig(updates: Partial<FacilitatorConfig>): Promise<{
        success: boolean;
        errors?: string[];
        warnings?: string[];
    }>;
    updateNetwork(networkId: string, config: Partial<NetworkConfig>): Promise<{
        success: boolean;
        errors?: string[];
    }>;
    updateScheme(schemeId: string, config: Partial<SchemeConfig>): Promise<{
        success: boolean;
        errors?: string[];
    }>;
    saveConfig(filePath?: string): Promise<{
        success: boolean;
        error?: string;
    }>;
    loadConfig(filePath?: string): Promise<{
        success: boolean;
        errors?: string[];
        warnings?: string[];
    }>;
    getConfigManager(): FacilitatorConfigManager;
    private validatePaymentRequest;
    private getOptimalChainClient;
    private getOptimalSchemeHandler;
    private isSchemeSupportedOnNetwork;
    private executeWithConcurrencyControl;
    private processQueue;
    private withTimeout;
    private getChainClient;
    returnChainClient(chainId: string, client: ChainClient): Promise<void>;
    getPoolStats(): Record<string, any>;
    healthCheck(): Promise<boolean>;
    private mapErrorToEnum;
    close(): Promise<void>;
}
//# sourceMappingURL=facilitator.d.ts.map