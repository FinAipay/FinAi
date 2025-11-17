/**
 * FinAI Configuration System Types
 *
 * This file defines the types and interfaces for the configuration system.
 */

import { z } from 'zod';

// ============================================================================
// Configuration Layer Types
// ============================================================================

/**
 * Configuration layers (in order of precedence)
 */
export const CONFIG_LAYERS = [
  'default',     // Built-in defaults
  'environment', // Environment variables
  'file',        // Configuration files
  'runtime',     // Runtime overrides
] as const;

export type ConfigLayer = typeof CONFIG_LAYERS[number];

// ============================================================================
// Application Configuration
// ============================================================================

/**
 * Application configuration schema
 */
export const ApplicationConfigSchema = z.object({
  name: z.string().default('FinAI'),
  version: z.string().default('1.0.0'),
  environment: z.enum(['development', 'staging', 'production']).default('development'),
  logLevel: z.enum(['debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  port: z.number().int().min(1).max(65535).default(3000),
  host: z.string().default('localhost'),
  baseUrl: z.string().url().optional(),
});

export type ApplicationConfig = z.infer<typeof ApplicationConfigSchema>;

// ============================================================================
// Chain Configuration
// ============================================================================

/**
 * Individual chain configuration
 */
export const ChainConfigSchema = z.object({
  name: z.string(),
  type: z.enum(['evm', 'svm']),
  rpcUrl: z.string().url(),
  backupRpcUrls: z.array(z.string().url()).optional().default([]),
  chainId: z.number().int().positive().optional(), // EVM only
  nativeCurrency: z.object({
    name: z.string(),
    symbol: z.string(),
    decimals: z.number().int().min(0).max(18),
  }),
  blockExplorerUrl: z.string().url().optional(),
  isTestnet: z.boolean().optional().default(false),
  enabled: z.boolean().optional().default(true),
});

export type ChainConfig = z.infer<typeof ChainConfigSchema>;

/**
 * Chains configuration (map of chainId to config)
 */
export const ChainsConfigSchema = z.record(ChainConfigSchema);

export type ChainsConfig = z.infer<typeof ChainsConfigSchema>;

// ============================================================================
// Security Configuration
// ============================================================================

/**
 * Security configuration schema
 */
export const SecurityConfigSchema = z.object({
  encryption: z.object({
    algorithm: z.string().default('aes-256-cbc'),
    keySize: z.number().int().default(256),
  }),
  jwt: z.object({
    secret: z.string().optional(), // Required in production
    expiresIn: z.string().default('24h'),
    issuer: z.string().default('finai'),
    audience: z.string().optional(),
  }),
  cors: z.object({
    origins: z.array(z.string()).default(['*']),
    methods: z.array(z.string()).default(['GET', 'POST', 'PUT', 'DELETE']),
    headers: z.array(z.string()).default(['*']),
    credentials: z.boolean().default(false),
  }),
  rateLimit: z.object({
    windowMs: z.number().int().default(900000), // 15 minutes
    maxRequests: z.number().int().default(100),
    skipSuccessfulRequests: z.boolean().default(false),
    skipFailedRequests: z.boolean().default(false),
  }),
  helmet: z.object({
    contentSecurityPolicy: z.boolean().default(true),
    hsts: z.boolean().default(true),
  }),
});

export type SecurityConfig = z.infer<typeof SecurityConfigSchema>;

// ============================================================================
// Facilitator Configuration
// ============================================================================

/**
 * Facilitator configuration schema
 */
export const FacilitatorConfigSchema = z.object({
  enabled: z.boolean().default(true),
  supportedSchemes: z.array(z.string()).default(['exact', 'exact-permit']),
  supportedNetworks: z.array(z.string()).default([]),
  settlement: z.object({
    confirmations: z.number().int().min(1).default(12),
    timeout: z.number().int().min(1000).default(300000), // 5 minutes
    retryAttempts: z.number().int().min(0).default(3),
    retryDelay: z.number().int().min(0).default(5000),
  }),
  pools: z.object({
    minConnections: z.number().int().min(0).default(1),
    maxConnections: z.number().int().min(1).default(10),
    idleTimeout: z.number().int().min(0).default(30000),
    acquireTimeout: z.number().int().min(0).default(60000),
  }),
  privateKeys: z.record(z.string()).optional(), // Encrypted private keys
});

export type FacilitatorConfig = z.infer<typeof FacilitatorConfigSchema>;

// ============================================================================
// Database Configuration
// ============================================================================

/**
 * Database configuration schema
 */
export const DatabaseConfigSchema = z.object({
  type: z.enum(['postgres', 'mysql', 'mongodb', 'redis', 'sqlite']).default('postgres'),
  host: z.string().default('localhost'),
  port: z.number().int().min(1).max(65535),
  database: z.string(),
  username: z.string().optional(),
  password: z.string().optional(),
  ssl: z.boolean().optional().default(false),
  connectionTimeout: z.number().int().min(0).optional().default(10000),
  connectionPool: z.object({
    min: z.number().int().min(0).default(1),
    max: z.number().int().min(1).default(10),
    idleTimeoutMillis: z.number().int().min(0).default(30000),
    acquireTimeoutMillis: z.number().int().min(0).default(60000),
  }).optional(),
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

// ============================================================================
// Complete Configuration Schema
// ============================================================================

/**
 * Complete FinAI configuration schema
 */
export const FinAIConfigSchema = z.object({
  application: ApplicationConfigSchema,
  chains: ChainsConfigSchema,
  security: SecurityConfigSchema,
  facilitator: FacilitatorConfigSchema,
  database: DatabaseConfigSchema.optional(),
});

export type FinAIConfig = z.infer<typeof FinAIConfigSchema>;

// ============================================================================
// Configuration Provider Interfaces
// ============================================================================

/**
 * Configuration provider interface
 */
export interface ConfigProvider {
  /**
   * Load configuration from this provider
   */
  load(): Promise<Partial<FinAIConfig>>;

  /**
   * Get provider name
   */
  getName(): string;

  /**
   * Check if provider is available
   */
  isAvailable(): boolean;

  /**
   * Watch for configuration changes (optional)
   */
  watch?(callback: (config: Partial<FinAIConfig>) => void): void;
}

/**
 * Configuration manager interface
 */
export interface ConfigManager {
  /**
   * Load complete configuration
   */
  load(): Promise<FinAIConfig>;

  /**
   * Get current configuration
   */
  getConfig(): FinAIConfig;

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<FinAIConfig>): Promise<void>;

  /**
   * Watch for configuration changes
   */
  watch(callback: (config: FinAIConfig) => void): void;

  /**
   * Validate configuration
   */
  validate(config: FinAIConfig): Promise<{ isValid: boolean; errors: string[] }>;

  /**
   * Get configuration value by path
   */
  get<T = any>(path: string): T | undefined;

  /**
   * Set configuration value by path
   */
  set(path: string, value: any): Promise<void>;
}

// ============================================================================
// Configuration Validation
// ============================================================================

/**
 * Validation result
 */
export const ValidationResultSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(z.object({
    path: z.string(),
    message: z.string(),
    code: z.string().optional(),
  })),
});

export type ValidationResult = z.infer<typeof ValidationResultSchema>;

/**
 * Configuration validator interface
 */
export interface ConfigValidator {
  /**
   * Validate configuration
   */
  validate(config: FinAIConfig): Promise<ValidationResult>;

  /**
   * Get validator name
   */
  getName(): string;
}

// ============================================================================
// Environment Variable Mapping
// ============================================================================

/**
 * Environment variable mapping
 */
export interface EnvMapping {
  /**
   * Environment variable name
   */
  env: string;

  /**
   * Configuration path (dot notation)
   */
  path: string;

  /**
   * Value transformer
   */
  transform?: (value: string) => any;

  /**
   * Default value
   */
  default?: any;

  /**
   * Required flag
   */
  required?: boolean;
}

/**
 * Default environment variable mappings
 */
export const DEFAULT_ENV_MAPPINGS: EnvMapping[] = [
  // Application
  { env: 'FINAI_NAME', path: 'application.name' },
  { env: 'FINAI_VERSION', path: 'application.version' },
  { env: 'FINAI_ENV', path: 'application.environment' },
  { env: 'FINAI_LOG_LEVEL', path: 'application.logLevel' },
  { env: 'FINAI_PORT', path: 'application.port', transform: parseInt },
  { env: 'FINAI_HOST', path: 'application.host' },

  // Security
  { env: 'FINAI_JWT_SECRET', path: 'security.jwt.secret' },
  { env: 'FINAI_JWT_EXPIRES_IN', path: 'security.jwt.expiresIn' },

  // Facilitator
  {
    env: 'FINAI_SUPPORTED_SCHEMES',
    path: 'facilitator.supportedSchemes',
    transform: (v) => v.split(',')
  },
  {
    env: 'FINAI_SUPPORTED_NETWORKS',
    path: 'facilitator.supportedNetworks',
    transform: (v) => v.split(',')
  },
];

// ============================================================================
// Export all schemas
// ============================================================================

export const ConfigSchemas = {
  ApplicationConfig: ApplicationConfigSchema,
  ChainConfig: ChainConfigSchema,
  ChainsConfig: ChainsConfigSchema,
  SecurityConfig: SecurityConfigSchema,
  FacilitatorConfig: FacilitatorConfigSchema,
  DatabaseConfig: DatabaseConfigSchema,
  FinAIConfig: FinAIConfigSchema,
  ValidationResult: ValidationResultSchema,
} as const;
