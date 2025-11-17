import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';
import { createFinAIError, ERROR_CODES } from '@finai/core';
export class FacilitatorConfigManager extends EventEmitter {
    config;
    configFile;
    fileWatcher;
    validationCache = new Map();
    constructor(initialConfig, configFile) {
        super();
        this.config = { ...initialConfig };
        this.configFile = configFile;
        if (configFile) {
            this.startFileWatching();
        }
    }
    getConfig() {
        return { ...this.config };
    }
    async updateConfig(updates) {
        const newConfig = { ...this.config, ...updates };
        const validation = await this.validateConfig(newConfig);
        if (!validation.isValid) {
            return validation;
        }
        await this.applyConfigUpdates(updates);
        return { isValid: true, errors: [], warnings: validation.warnings };
    }
    async updateNetwork(networkId, networkConfig) {
        const existingIndex = this.config.networks.findIndex(n => n.id === networkId);
        if (existingIndex >= 0) {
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
            });
        }
        else {
            const newValue = { ...networkConfig, id: networkId };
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
            });
        }
        return { isValid: true, errors: [], warnings: [] };
    }
    removeNetwork(networkId) {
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
        });
        return true;
    }
    async updateScheme(schemeId, schemeConfig) {
        const existingIndex = this.config.schemes.findIndex(s => s.id === schemeId);
        if (existingIndex >= 0) {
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
            });
        }
        else {
            const newValue = { ...schemeConfig, id: schemeId };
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
            });
        }
        return { isValid: true, errors: [], warnings: [] };
    }
    removeScheme(schemeId) {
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
        });
        return true;
    }
    updatePerformanceConfig(performanceConfig) {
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
        });
        return { isValid: true, errors: [], warnings: [] };
    }
    updateSettlementConfig(settlementConfig) {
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
        });
        return { isValid: true, errors: [], warnings: [] };
    }
    async loadFromFile(filePath) {
        const configPath = filePath || this.configFile;
        if (!configPath) {
            throw createFinAIError(new Error('No configuration file specified'), ERROR_CODES.CONFIG_MISSING);
        }
        try {
            const configData = await fs.readFile(configPath, 'utf-8');
            const newConfig = JSON.parse(configData);
            return this.updateConfig(newConfig);
        }
        catch (error) {
            return {
                isValid: false,
                errors: [`Failed to load config from file: ${error instanceof Error ? error.message : 'Unknown error'}`],
                warnings: [],
            };
        }
    }
    async saveToFile(filePath) {
        const configPath = filePath || this.configFile;
        if (!configPath) {
            throw createFinAIError(new Error('No configuration file specified'), ERROR_CODES.CONFIG_MISSING);
        }
        const dir = path.dirname(configPath);
        await fs.mkdir(dir, { recursive: true });
        const configData = JSON.stringify(this.config, null, 2);
        await fs.writeFile(configPath, configData, 'utf-8');
    }
    async validateConfig(config) {
        const errors = [];
        const warnings = [];
        for (const network of config.networks) {
            const networkValidation = await this.validateNetworkConfig(network);
            errors.push(...networkValidation.errors);
            warnings.push(...networkValidation.warnings);
        }
        for (const scheme of config.schemes) {
            const schemeValidation = await this.validateSchemeConfig(scheme);
            errors.push(...schemeValidation.errors);
            warnings.push(...schemeValidation.warnings);
        }
        const performanceValidation = this.validatePerformanceConfig(config.performance);
        errors.push(...performanceValidation.errors);
        warnings.push(...performanceValidation.warnings);
        const settlementValidation = this.validateSettlementConfig(config.settlement);
        errors.push(...settlementValidation.errors);
        warnings.push(...settlementValidation.warnings);
        const crossValidation = this.validateConfigConsistency(config);
        errors.push(...crossValidation.errors);
        warnings.push(...crossValidation.warnings);
        return {
            isValid: errors.length === 0,
            errors,
            warnings,
        };
    }
    async validateNetworkConfig(config) {
        const errors = [];
        const warnings = [];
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
        }
        else {
            for (const url of config.rpcUrls) {
                try {
                    new URL(url);
                }
                catch {
                    errors.push(`Invalid RPC URL: ${url}`);
                }
            }
        }
        if (!config.nativeCurrency) {
            errors.push('Native currency configuration is required');
        }
        else {
            if (!config.nativeCurrency.name || !config.nativeCurrency.symbol) {
                errors.push('Native currency name and symbol are required');
            }
        }
        if (config.type === 'evm' && !config.chainId) {
            errors.push('Chain ID is required for EVM networks');
        }
        if (config.type === 'svm' && !config.genesisHash) {
            warnings.push('Genesis hash is recommended for SVM networks');
        }
        return { isValid: errors.length === 0, errors, warnings };
    }
    async validateSchemeConfig(config) {
        const errors = [];
        const warnings = [];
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
        }
        else {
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
    validatePerformanceConfig(config) {
        const errors = [];
        const warnings = [];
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
    validateSettlementConfig(config) {
        const errors = [];
        const warnings = [];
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
    validateConfigConsistency(config) {
        const errors = [];
        const warnings = [];
        const networkIds = new Set(config.networks.map(n => n.id));
        for (const scheme of config.schemes) {
            for (const networkId of scheme.supportedNetworks) {
                if (!networkIds.has(networkId)) {
                    warnings.push(`Scheme "${scheme.id}" references unknown network "${networkId}"`);
                }
            }
        }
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
    async applyConfigUpdates(updates) {
        if (updates.networks) {
            this.config.networks = updates.networks;
        }
        if (updates.schemes) {
            this.config.schemes = updates.schemes;
        }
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
    startFileWatching() {
        if (!this.configFile)
            return;
        const watchInterval = setInterval(async () => {
            try {
                const stats = await fs.stat(this.configFile);
                if (Date.now() - stats.mtime.getTime() < 1000) {
                    console.log('Configuration file changed, reloading...');
                    await this.loadFromFile();
                }
            }
            catch (error) {
            }
        }, 2000);
        this.watchInterval = watchInterval;
    }
    async close() {
        if (this.watchInterval) {
            clearInterval(this.watchInterval);
        }
        if (this.fileWatcher) {
            await this.fileWatcher.close();
        }
        this.emit('closed');
    }
}
//# sourceMappingURL=config-manager.js.map