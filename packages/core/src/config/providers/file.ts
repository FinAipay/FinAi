/**
 * File Configuration Provider
 *
 * Loads configuration from JSON or YAML files.
 */

import { readFileSync, existsSync, watchFile } from 'fs';
import { resolve, extname } from 'path';
import { ConfigProvider } from '../types';
import { FinAIConfig } from '../types';

export class FileConfigProvider implements ConfigProvider {
  private configPath: string;
  private format: 'json' | 'yaml';

  constructor(configPath: string) {
    this.configPath = resolve(configPath);
    const ext = extname(configPath).toLowerCase();

    if (ext === '.json') {
      this.format = 'json';
    } else if (ext === '.yaml' || ext === '.yml') {
      this.format = 'yaml';
    } else {
      throw new Error(`Unsupported config file format: ${ext}. Use .json or .yaml`);
    }
  }

  async load(): Promise<Partial<FinAIConfig>> {
    if (!existsSync(this.configPath)) {
      console.warn(`Configuration file not found: ${this.configPath}`);
      return {};
    }

    try {
      const content = readFileSync(this.configPath, 'utf-8');

      if (this.format === 'json') {
        return JSON.parse(content);
      } else {
        // For YAML support, we'd need to add a YAML parser dependency
        // For now, we'll throw an error
        throw new Error('YAML support not implemented. Please use JSON format.');
      }
    } catch (error) {
      throw new Error(`Failed to load config from ${this.configPath}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  getName(): string {
    return `file:${this.configPath}`;
  }

  isAvailable(): boolean {
    return existsSync(this.configPath);
  }

  watch(callback: (config: Partial<FinAIConfig>) => void): void {
    watchFile(this.configPath, { persistent: false }, async (curr, prev) => {
      if (curr.mtime !== prev.mtime) {
        try {
          const newConfig = await this.load();
          callback(newConfig);
        } catch (error) {
          console.error(`Failed to reload config from ${this.configPath}:`, error);
        }
      }
    });
  }

  /**
   * Get the configuration file path
   */
  getConfigPath(): string {
    return this.configPath;
  }

  /**
   * Check if the file exists
   */
  exists(): boolean {
    return existsSync(this.configPath);
  }

  /**
   * Get file format
   */
  getFormat(): string {
    return this.format;
  }
}
