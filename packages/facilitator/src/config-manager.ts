/**
 * Configuration Manager for Hot Reloading
 *
 * Supports runtime configuration updates without service restart.
 */

import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';
import { FacilitatorConfig, NetworkConfig, SchemeConfig } from './facilitator';
import { createFinAIError, ERROR_CODES } from '@finai/core';

export interface ConfigUpdateEvent {
  type: 'network_added' | 'network_updated' | 'network_removed' |
        'scheme_added' | 'scheme_updated' | 'scheme_removed' |
        'performance_updated' | 'settlement_updated';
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

/**
 * Configuration Manager with Hot Reload Support
 */
export class FacilitatorConfigManager extends EventEmitter {
  private config: FacilitatorConfig;
  private configFile?: string;
  private fileWatcher?: fs.FileHandle;
  private validationCache = new Map<string, ConfigValidationResult>();

  constructor(initialConfig: FacilitatorConfig, configFile?: string) {
    super();
    this.config = { ...initialConfig };
    this.configFile = configFile;

    if (configFile) {
      this.startFileWatching();
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): FacilitatorConfig {
    return { ...this.config };
  }

  /**
   * Update configuration partially
   */
  async updateConfig(updates: Partial<FacilitatorConfig>): Promise<ConfigValidationResult> {
    const newConfig = { ...this.config, ...updates };

    // Validate the new configuration
    const validation = await this.validateConfig(newConfig);
    if (!validation.isValid) {
      return validation;
    }

    // Apply updates and emit events
    await this.applyConfigUpdates(updates);

    return { isValid: true, errors: [], warnings: validation.warnings };
  }

  /**
   * Add or update network configuration
   */
  async updateNetwork(networkId: string, networkConfig: Partial<NetworkConfig>): Promise<ConfigValidationResult> {
    const existingIndex = this.config.networks.findIndex(n => n.id === networkId);

    if (existingIndex >= 0) {
      // Update existing network
      const oldValue = this.config.networks[existingIndex];
      const newValue = { ...oldValue, ...networkConfig };

      const validation = await this.validateNetworkConfig(newValue);
      if (!validation.isValid) {
        return validation;
      }

      this.config.networks[existingIndex] = newValue;

      this.emit('configUpdate', {
        type: 'network_updated',
        key: networkId,
        oldValue,
        newValue,
        timestamp: new Date(),
      } as ConfigUpdateEvent);
    } else {
      // Add new network
      const newValue = { ...networkConfig, id: networkId } as NetworkConfig;

      const validation = await this.validateNetworkConfig(newValue);
      if (!validation.isValid) {
        return validation;
      }

      this.config.networks.push(newValue);

      this.emit('configUpdate', {
        type: 'network_added',
        key: networkId,
        newValue,
        timestamp: new Date(),
      } as ConfigUpdateEvent);
    }

    return { isValid: true, errors: [], warnings: [] };
  }

  /**
   * Remove network configuration
   */
  removeNetwork(networkId: string): boolean {
    const index = this.config.networks.findIndex(n => n.id === networkId);
    if (index === -1) {
      return false;
    }

    const removedNetwork = this.config.networks.splice(index, 1)[0];

    this.emit('configUpdate', {
      type: 'network_removed',
      key: networkId,
      oldValue: removedNetwork,
      timestamp: new Date(),
    } as ConfigUpdateEvent);

    return true;
  }

  /**
   * Add or update scheme configuration
   */
  async updateScheme(schemeId: string, schemeConfig: Partial<SchemeConfig>): Promise<ConfigValidationResult> {
    const existingIndex = this.config.schemes.findIndex(s => s.id === schemeId);

    if (existingIndex >= 0) {
      // Update existing scheme
      const oldValue = this.config.schemes[existingIndex];
      const newValue = { ...oldValue, ...schemeConfig };

      const validation = await this.validateSchemeConfig(newValue);
      if (!validation.isValid) {
        return validation;
      }

      this.config.schemes[existingIndex] = newValue;

      this.emit('configUpdate', {
        type: 'scheme_updated',
        key: schemeId,
        oldValue,
        newValue,
        timestamp: new Date(),
      } as ConfigUpdateEvent);
    } else {
      // Add new scheme
      const newValue = { ...schemeConfig, id: schemeId } as SchemeConfig;

      const validation = await this.validateSchemeConfig(newValue);
      if (!validation.isValid) {
        return validation;
      }

      this.config.schemes.push(newValue);

      this.emit('configUpdate', {
        type: 'scheme_added',
        key: schemeId,
        newValue,
        timestamp: new Date(),
      } as ConfigUpdateEvent);
    }

    return { isValid: true, errors: [], warnings: [] };
  }

  /**
   * Remove scheme configuration
   */
  removeScheme(schemeId: string): boolean {
    const index = this.config.schemes.findIndex(s => s.id === schemeId);
    if (index === -1) {
      return false;
    }

    const removedScheme = this.config.schemes.splice(index, 1)[0];

    this.emit('configUpdate', {
      type: 'scheme_removed',
      key: schemeId,
      oldValue: removedScheme,
      timestamp: new Date(),
    } as ConfigUpdateEvent);

    return true;
  }

  /**
   * Update performance configuration
   */
  updatePerformanceConfig(performanceConfig: Partial<FacilitatorConfig['performance']>): ConfigValidationResult {
    const validation = this.validatePerformanceConfig(performanceConfig);
    if (!validation.isValid) {
      return validation;
    }

    const oldValue = this.config.performance;
    this.config.performance = { ...this.config.performance, ...performanceConfig };

    this.emit('configUpdate', {
      type: 'performance_updated',
      key: 'performance',
      oldValue,
      newValue: this.config.performance,
      timestamp: new Date(),
    } as ConfigUpdateEvent);

    return { isValid: true, errors: [], warnings: [] };
  }

  /**
   * Update settlement configuration
   */
  updateSettlementConfig(settlementConfig: Partial<FacilitatorConfig['settlement']>): ConfigValidationResult {
    const validation = this.validateSettlementConfig(settlementConfig);
    if (!validation.isValid) {
      return validation;
    }

    const oldValue = this.config.settlement;
    this.config.settlement = { ...this.config.settlement, ...settlementConfig };

    this.emit('configUpdate', {
      type: 'settlement_updated',
      key: 'settlement',
      oldValue,
      newValue: this.config.settlement,
      timestamp: new Date(),
    } as ConfigUpdateEvent);

    return { isValid: true, errors: [], warnings: [] };
  }

  /**
   * Load configuration from file
   */
  async loadFromFile(filePath?: string): Promise<ConfigValidationResult> {
    const configPath = filePath || this.configFile;
    if (!configPath) {
      throw createFinAIError(
        new Error('No configuration file specified'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    try {
      const configData = await fs.readFile(configPath, 'utf-8');
      const newConfig = JSON.parse(configData);

      return this.updateConfig(newConfig);
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to load config from file: ${error instanceof Error ? error.message : 'Unknown error'}`],
        warnings: [],
      };
    }
  }

  /**
   * Save current configuration to file
   */
  async saveToFile(filePath?: string): Promise<void> {
    const configPath = filePath || this.configFile;
    if (!configPath) {
      throw createFinAIError(
        new Error('No configuration file specified'),
        ERROR_CODES.CONFIG_MISSING
      );
    }

    // Create directory if it doesn't exist
    const dir = path.dirname(configPath);
    await fs.mkdir(dir, { recursive: true });

    // Save configuration
    const configData = JSON.stringify(this.config, null, 2);
    await fs.writeFile(configPath, configData, 'utf-8');
  }

  /**
   * Validate entire configuration
   */
  private async validateConfig(config: FacilitatorConfig): Promise<ConfigValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate networks
    for (const network of config.networks) {
      const networkValidation = await this.validateNetworkConfig(network);
      errors.push(...networkValidation.errors);
      warnings.push(...networkValidation.warnings);
    }

    // Validate schemes
    for (const scheme of config.schemes) {
      const schemeValidation = await this.validateSchemeConfig(scheme);
      errors.push(...schemeValidation.errors);
      warnings.push(...schemeValidation.warnings);
    }

    // Validate performance config
    const performanceValidation = this.validatePerformanceConfig(config.performance);
    errors.push(...performanceValidation.errors);
    warnings.push(...performanceValidation.warnings);

    // Validate settlement config
    const settlementValidation = this.validateSettlementConfig(config.settlement);
    errors.push(...settlementValidation.errors);
    warnings.push(...settlementValidation.warnings);

    // Cross-validation
    const crossValidation = this.validateConfigConsistency(config);
    errors.push(...crossValidation.errors);
    warnings.push(...crossValidation.warnings);

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate network configuration
   */
  private async validateNetworkConfig(config: NetworkConfig): Promise<ConfigValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic validation
    if (!config.id || typeof config.id !== 'string') {
      errors.push('Network ID is required and must be a string');
    }

    if (!config.name || typeof config.name !== 'string') {
      errors.push('Network name is required and must be a string');
    }

    if (!['evm', 'svm'].includes(config.type)) {
      errors.push('Network type must be either "evm" or "svm"');
    }

    if (!Array.isArray(config.rpcUrls) || config.rpcUrls.length === 0) {
      errors.push('At least one RPC URL is required');
    } else {
      // Validate RPC URLs
      for (const url of config.rpcUrls) {
        try {
          new URL(url);
        } catch {
          errors.push(`Invalid RPC URL: ${url}`);
        }
      }
    }

    // Validate native currency
    if (!config.nativeCurrency) {
      errors.push('Native currency configuration is required');
    } else {
      if (!config.nativeCurrency.name || !config.nativeCurrency.symbol) {
        errors.push('Native currency name and symbol are required');
      }
    }

    // Type-specific validation
    if (config.type === 'evm' && !config.chainId) {
      errors.push('Chain ID is required for EVM networks');
    }

    if (config.type === 'svm' && !config.genesisHash) {
      warnings.push('Genesis hash is recommended for SVM networks');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate scheme configuration
   */
  private async validateSchemeConfig(config: SchemeConfig): Promise<ConfigValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!config.id || typeof config.id !== 'string') {
      errors.push('Scheme ID is required and must be a string');
    }

    if (!config.name || typeof config.name !== 'string') {
      errors.push('Scheme name is required and must be a string');
    }

    if (!Array.isArray(config.supportedNetworks) || config.supportedNetworks.length === 0) {
      errors.push('At least one supported network is required');
    }

    if (!Array.isArray(config.capabilities) || config.capabilities.length === 0) {
      errors.push('At least one capability is required');
    } else {
      const validCapabilities = ['verification', 'settlement'];
      const invalidCapabilities = config.capabilities.filter(c => !validCapabilities.includes(c));
      if (invalidCapabilities.length > 0) {
        errors.push(`Invalid capabilities: ${invalidCapabilities.join(', ')}`);
      }
    }

    if (typeof config.priority !== 'number' || config.priority < 0) {
      warnings.push('Priority should be a non-negative number');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate performance configuration
   */
  private validatePerformanceConfig(config: Partial<FacilitatorConfig['performance']>): ConfigValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (config.maxConcurrentRequests && config.maxConcurrentRequests <= 0) {
      errors.push('Max concurrent requests must be greater than 0');
    }

    if (config.requestQueueSize && config.requestQueueSize <= 0) {
      errors.push('Request queue size must be greater than 0');
    }

    if (config.cacheTTL && config.cacheTTL <= 0) {
      errors.push('Cache TTL must be greater than 0');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate settlement configuration
   */
  private validateSettlementConfig(config: Partial<FacilitatorConfig['settlement']>): ConfigValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (config.defaultConfirmations && config.defaultConfirmations <= 0) {
      errors.push('Default confirmations must be greater than 0');
    }

    if (config.timeout && config.timeout <= 0) {
      errors.push('Settlement timeout must be greater than 0');
    }

    if (config.retryAttempts && config.retryAttempts < 0) {
      errors.push('Retry attempts cannot be negative');
    }

    if (config.retryDelay && config.retryDelay <= 0) {
      errors.push('Retry delay must be greater than 0');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate configuration consistency
   */
  private validateConfigConsistency(config: FacilitatorConfig): ConfigValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check that schemes reference existing networks
    const networkIds = new Set(config.networks.map(n => n.id));

    for (const scheme of config.schemes) {
      for (const networkId of scheme.supportedNetworks) {
        if (!networkIds.has(networkId)) {
          warnings.push(`Scheme "${scheme.id}" references unknown network "${networkId}"`);
        }
      }
    }

    // Check for duplicate IDs
    const networkIdsArray = config.networks.map(n => n.id);
    const duplicateNetworks = networkIdsArray.filter((id, index) => networkIdsArray.indexOf(id) !== index);
    if (duplicateNetworks.length > 0) {
      errors.push(`Duplicate network IDs: ${duplicateNetworks.join(', ')}`);
    }

    const schemeIdsArray = config.schemes.map(s => s.id);
    const duplicateSchemes = schemeIdsArray.filter((id, index) => schemeIdsArray.indexOf(id) !== index);
    if (duplicateSchemes.length > 0) {
      errors.push(`Duplicate scheme IDs: ${duplicateSchemes.join(', ')}`);
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  /**
   * Apply configuration updates
   */
  private async applyConfigUpdates(updates: Partial<FacilitatorConfig>): Promise<void> {
    // Apply network updates
    if (updates.networks) {
      this.config.networks = updates.networks;
    }

    // Apply scheme updates
    if (updates.schemes) {
      this.config.schemes = updates.schemes;
    }

    // Apply other configuration updates
    if (updates.connectionPool) {
      this.config.connectionPool = { ...this.config.connectionPool, ...updates.connectionPool };
    }

    if (updates.settlement) {
      this.config.settlement = { ...this.config.settlement, ...updates.settlement };
    }

    if (updates.performance) {
      this.config.performance = { ...this.config.performance, ...updates.performance };
    }

    if (updates.monitoring) {
      this.config.monitoring = { ...this.config.monitoring, ...updates.monitoring };
    }
  }

  /**
   * Start file watching for hot reload
   */
  private startFileWatching(): void {
    if (!this.configFile) return;

    // Watch for file changes (simplified - in production use chokidar or similar)
    const watchInterval = setInterval(async () => {
      try {
        const stats = await fs.stat(this.configFile!);
        // Check if file was modified recently (within last second)
        if (Date.now() - stats.mtime.getTime() < 1000) {
          console.log('Configuration file changed, reloading...');
          await this.loadFromFile();
        }
      } catch (error) {
        // File might not exist or be inaccessible
      }
    }, 2000); // Check every 2 seconds

    // Store interval for cleanup
    (this as any).watchInterval = watchInterval;
  }

  /**
   * Stop configuration manager
   */
  async close(): Promise<void> {
    if ((this as any).watchInterval) {
      clearInterval((this as any).watchInterval);
    }

    if (this.fileWatcher) {
      await this.fileWatcher.close();
    }

    this.emit('closed');
  }
}
