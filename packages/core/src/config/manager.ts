/**
 * Configuration Manager
 *
 * Manages loading, validation, and access to FinAI configuration.
 */

import { deepMerge } from '../utils/object';
import { ConfigManager, ConfigProvider, ConfigValidator, FinAIConfig } from './types';
import { FinAIConfigSchema } from './types';

export class ConfigurationManager implements ConfigManager {
  private config: FinAIConfig | null = null;
  private providers: ConfigProvider[] = [];
  private validators: ConfigValidator[] = [];
  private watchers: Array<(config: FinAIConfig) => void> = [];

  constructor(providers: ConfigProvider[] = []) {
    this.providers = providers;
  }

  async load(): Promise<FinAIConfig> {
    // Load configuration from all providers in order
    const configs: Partial<FinAIConfig>[] = [];

    for (const provider of this.providers) {
      if (provider.isAvailable()) {
        try {
          const config = await provider.load();
          configs.push(config);
        } catch (error) {
          console.warn(`Failed to load config from ${provider.getName()}:`, error);
        }
      }
    }

    // Merge configurations (later providers override earlier ones)
    this.config = configs.reduce((merged: Partial<FinAIConfig> | null, config: Partial<FinAIConfig>) => {
      return merged ? deepMerge(merged, config) : config;
    }, null) as FinAIConfig;

    // Validate configuration
    const validation = await this.validate(this.config);
    if (!validation.isValid) {
      throw new Error(`Configuration validation failed:\n${validation.errors.join('\n')}`);
    }

    // Notify watchers
    this.notifyWatchers();

    return this.config;
  }

  getConfig(): FinAIConfig {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call load() first.');
    }
    return this.config;
  }

  async updateConfig(updates: Partial<FinAIConfig>): Promise<void> {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call load() first.');
    }

    // Merge updates
    this.config = deepMerge(this.config, updates) as FinAIConfig;

    // Validate updated configuration
    const validation = await this.validate(this.config);
    if (!validation.isValid) {
      throw new Error(`Configuration validation failed:\n${validation.errors.join('\n')}`);
    }

    // Notify watchers
    this.notifyWatchers();
  }

  watch(callback: (config: FinAIConfig) => void): void {
    this.watchers.push(callback);

    // Note: Watchers are only called on configuration changes, not on registration
    // If you need the current config, call getConfig() directly
  }

  async validate(config: FinAIConfig): Promise<{ isValid: boolean; errors: string[] }> {
    // Schema validation
    const schemaResult = FinAIConfigSchema.safeParse(config);
    if (!schemaResult.success) {
      return {
        isValid: false,
        errors: schemaResult.error.errors.map(err => `${err.path.join('.')}: ${err.message}`),
      };
    }

    // Custom validation
    for (const validator of this.validators) {
      try {
        const result = await validator.validate(config);
        if (!result.isValid) {
          return {
            isValid: false,
            errors: result.errors.map(err =>
              typeof err === 'string' ? err : `${err.path}: ${err.message}`
            ),
          };
        }
      } catch (error) {
        return {
          isValid: false,
          errors: [`Validator ${validator.getName()} failed: ${error instanceof Error ? error.message : String(error)}`],
        };
      }
    }

    return { isValid: true, errors: [] };
  }

  get<T = any>(path: string): T | undefined {
    if (!this.config) {
      return undefined;
    }

    const keys = path.split('.');
    let current: any = this.config;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return undefined;
      }
    }

    return current as T;
  }

  async set(path: string, value: any): Promise<void> {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call load() first.');
    }

    const keys = path.split('.');
    let current: any = this.config;

    // Navigate to the parent object
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (key !== undefined && (!(key in current) || typeof current[key] !== 'object' || current[key] === null)) {
        current[key] = {};
      }
      if (key !== undefined) {
        current = current[key];
      }
    }

    // Set the value
    const lastKey = keys[keys.length - 1];
    if (lastKey !== undefined) {
      current[lastKey] = value;
    }

    // Validate and notify
    const validation = await this.validate(this.config);
    if (!validation.isValid) {
      throw new Error(`Configuration validation failed:\n${validation.errors.join('\n')}`);
    }

    this.notifyWatchers();
  }

  /**
   * Add a configuration provider
   */
  addProvider(provider: ConfigProvider): void {
    this.providers.push(provider);
  }

  /**
   * Remove a configuration provider
   */
  removeProvider(name: string): void {
    this.providers = this.providers.filter(p => p.getName() !== name);
  }

  /**
   * Get all providers
   */
  getProviders(): ConfigProvider[] {
    return [...this.providers];
  }

  /**
   * Add a configuration validator
   */
  addValidator(validator: ConfigValidator): void {
    this.validators.push(validator);
  }

  /**
   * Remove a configuration validator
   */
  removeValidator(name: string): void {
    this.validators = this.validators.filter(v => v.getName() !== name);
  }

  /**
   * Get all validators
   */
  getValidators(): ConfigValidator[] {
    return [...this.validators];
  }

  /**
   * Clear all watchers
   */
  clearWatchers(): void {
    this.watchers = [];
  }

  /**
   * Notify all watchers of configuration changes
   */
  private notifyWatchers(): void {
    if (!this.config) return;

    for (const watcher of this.watchers) {
      try {
        watcher(this.config);
      } catch (error) {
        console.error('Configuration watcher failed:', error);
      }
    }
  }
}
