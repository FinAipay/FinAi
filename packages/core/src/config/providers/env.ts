/**
 * Environment Variables Configuration Provider
 *
 * Loads configuration from environment variables.
 */

import { ConfigProvider, EnvMapping, DEFAULT_ENV_MAPPINGS } from '../types';
import { FinAIConfig } from '../types';

export class EnvironmentConfigProvider implements ConfigProvider {
  private mappings: EnvMapping[];

  constructor(customMappings: EnvMapping[] = []) {
    this.mappings = [...DEFAULT_ENV_MAPPINGS, ...customMappings];
  }

  async load(): Promise<Partial<FinAIConfig>> {
    const config: any = {};

    for (const mapping of this.mappings) {
      const envValue = process.env[mapping.env];

      if (envValue !== undefined) {
        // Apply transformation if specified
        let value = envValue;
        if (mapping.transform) {
          try {
            value = mapping.transform(envValue);
          } catch (error) {
            console.warn(`Failed to transform env var ${mapping.env}:`, error);
            continue;
          }
        }

        // Set value using dot notation path
        this.setNestedValue(config, mapping.path, value);
      } else if (mapping.required) {
        throw new Error(`Required environment variable ${mapping.env} is not set`);
      } else if (mapping.default !== undefined) {
        // Set default value
        this.setNestedValue(config, mapping.path, mapping.default);
      }
    }

    return config;
  }

  getName(): string {
    return 'environment';
  }

  isAvailable(): boolean {
    return true; // Environment variables are always available
  }

  watch(_callback: (config: Partial<FinAIConfig>) => void): void {
    // Environment variables don't support watching in most environments
    // In containerized environments, we might implement file watching for .env files
    // For now, this is a no-op
  }

  /**
   * Set a nested value using dot notation
   */
  private setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    let current: any = obj;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (key !== undefined && (!(key in current) || typeof current[key] !== 'object' || current[key] === null)) {
        current[key] = {};
      }
      if (key !== undefined) {
        current = current[key];
      }
    }

    const lastKey = keys[keys.length - 1];
    if (lastKey !== undefined) {
      current[lastKey] = value;
    }
  }

  /**
   * Add custom environment variable mapping
   */
  addMapping(mapping: EnvMapping): void {
    this.mappings.push(mapping);
  }

  /**
   * Remove environment variable mapping
   */
  removeMapping(env: string): void {
    this.mappings = this.mappings.filter(m => m.env !== env);
  }

  /**
   * Get all mappings
   */
  getMappings(): EnvMapping[] {
    return [...this.mappings];
  }
}
