/**
 * Configuration System
 */

// Types
export * from './types';

// Providers
export { EnvironmentConfigProvider } from './providers/env';
export { FileConfigProvider } from './providers/file';
export { DefaultConfigProvider } from './providers/default';

// Manager
export { ConfigurationManager } from './manager';

// Re-export commonly used types
export type {
  FinAIConfig,
  ApplicationConfig,
  ChainConfig,
  ChainsConfig,
  SecurityConfig,
  FacilitatorConfig,
  DatabaseConfig,
  ConfigProvider,
  ConfigManager,
  ConfigValidator,
  ValidationResult,
} from './types';
