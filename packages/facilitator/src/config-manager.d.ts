import { EventEmitter } from 'events';
import { FacilitatorConfig, NetworkConfig, SchemeConfig } from './facilitator';
export interface ConfigUpdateEvent {
    type: 'network_added' | 'network_updated' | 'network_removed' | 'scheme_added' | 'scheme_updated' | 'scheme_removed' | 'performance_updated' | 'settlement_updated';
    key: string;
    oldValue?: any;
    newValue?: any;
    timestamp: Date;
}
export interface ConfigValidationResult {
    isValid: boolean;
    errors: string[];
    warnings: string[];
}
export declare class FacilitatorConfigManager extends EventEmitter {
    private config;
    private configFile?;
    private fileWatcher?;
    private validationCache;
    constructor(initialConfig: FacilitatorConfig, configFile?: string);
    getConfig(): FacilitatorConfig;
    updateConfig(updates: Partial<FacilitatorConfig>): Promise<ConfigValidationResult>;
    updateNetwork(networkId: string, networkConfig: Partial<NetworkConfig>): Promise<ConfigValidationResult>;
    removeNetwork(networkId: string): boolean;
    updateScheme(schemeId: string, schemeConfig: Partial<SchemeConfig>): Promise<ConfigValidationResult>;
    removeScheme(schemeId: string): boolean;
    updatePerformanceConfig(performanceConfig: Partial<FacilitatorConfig['performance']>): ConfigValidationResult;
    updateSettlementConfig(settlementConfig: Partial<FacilitatorConfig['settlement']>): ConfigValidationResult;
    loadFromFile(filePath?: string): Promise<ConfigValidationResult>;
    saveToFile(filePath?: string): Promise<void>;
    private validateConfig;
    private validateNetworkConfig;
    private validateSchemeConfig;
    private validatePerformanceConfig;
    private validateSettlementConfig;
    private validateConfigConsistency;
    private applyConfigUpdates;
    private startFileWatching;
    close(): Promise<void>;
}
//# sourceMappingURL=config-manager.d.ts.map